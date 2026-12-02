import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import sharp from "sharp";
import type { PhotoGroup } from "../../src/lib/db/enums.ts";
import { e2eStore } from "./e2e-store.ts";

// The photos of the car page's e2e copies (FR-10): fields of their group's colour, each with its
// number, at the seed photos' widths (480, 960 and 1200). Each is written once to the run's local
// store, which every copy that shows it shares, and the global teardown removes. A photo's address
// is a path on the site, as the seed's are, so the page shows it on whichever origin a test reaches
// it by: the WebKit projects come through the HTTPS proxy. A test can watch which files a page asks
// for. TC-10-1's 18 photos are here for the gallery's and the viewer's journeys and baselines. A
// copy's official report, a PDF or a scan of the sheet, is stored the same way (FR-13.4).

/** A copy's photo, and what a test needs of it */
export type FixturePhoto = {
  readonly group: PhotoGroup;
  /** The dealer's alt text, in the languages they wrote it in */
  readonly alt?: Partial<Record<"ar" | "en", string>>;
  /** Portrait, 3:4, where the others are 4:3 */
  readonly portrait?: boolean;
  /** Files the store hasn't got, as a photo whose link broke */
  readonly broken?: boolean;
  /** The note of the inspection panel the photo is the close-up of, in the languages written */
  readonly note?: Partial<Record<"ar" | "en", string>>;
};

/** A photo's files and what its media row says of them */
type StoredPhoto = {
  readonly variants: Record<"480" | "960" | "1200", string>;
  readonly width: number;
  readonly height: number;
  readonly color: string;
  readonly bytes: number;
};

/** Photos of the group, as many as given */
export const inGroup = (count: number, group: PhotoGroup): FixturePhoto[] =>
  Array.from({ length: count }, () => ({ group }));

/** TC-10-1's car: 18 photos in the dealer's order, 3 of them imperfections: the 9th, 16th and 17th */
export const EIGHTEEN: readonly FixturePhoto[] = [
  ...inGroup(8, "exterior"),
  { group: "imperfection" },
  ...inGroup(4, "interior"),
  ...inGroup(2, "engine"),
  ...inGroup(2, "imperfection"),
  { group: "exterior" },
];

const WIDTHS = ["480", "960", "1200"] as const;

/** The stored photos' folder, and the path the site serves it at */
const FOLDER = "fixtures/photos";
const SERVED_AT = `/api/storage-local/files/${FOLDER}`;

/** Each group's colour, dark enough for the number's white */
const COLORS: Record<PhotoGroup, string> = {
  exterior: "#2f4858",
  interior: "#5a4632",
  engine: "#3d3d46",
  imperfection: "#6b2f2f",
};

/** The files this worker has written, by name, with their sizes */
const written = new Map<string, number>();

/** The photo at the place given (from 1), its files written to the store unless it is broken */
export async function storedPhoto(photo: FixturePhoto, place: number): Promise<StoredPhoto> {
  const shape = photo.portrait ? "portrait" : "landscape";
  const name = photo.broken ? `missing-${crypto.randomUUID()}` : `${photo.group}-${place}-${shape}`;
  const color = COLORS[photo.group];
  const sizes = await Promise.all(
    WIDTHS.map((width) => (photo.broken ? 1 : stored(`${name}-${width}.webp`, Number(width), photo, place, color))),
  );
  const largest = Number(WIDTHS.at(-1));
  return {
    variants: {
      "480": `${SERVED_AT}/${name}-480.webp`,
      "960": `${SERVED_AT}/${name}-960.webp`,
      "1200": `${SERVED_AT}/${name}-1200.webp`,
    },
    width: largest,
    height: heightOf(largest, photo),
    color,
    bytes: sizes.reduce((sum, size) => sum + size, 0),
  };
}

/** The path the site serves the stored photos at */
export const PHOTO_FILES = `${SERVED_AT}/`;

/** Watches the photo files the page asks for, and gives their names */
export function watchPhotoFiles(page: Page): () => string[] {
  const files: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(PHOTO_FILES)) files.push(pathname.slice(PHOTO_FILES.length));
  });
  return () => files;
}

const heightOf = (width: number, photo: FixturePhoto) => (photo.portrait ? (width * 4) / 3 : (width * 3) / 4);

/** A field of the colour with the text in its middle, in white, as a WebP */
function field(width: number, height: number, color: string, text: string): Promise<Buffer> {
  const label = `<svg width="${width}" height="${height}"><text x="50%" y="50%" fill="#ffffff" font-family="sans-serif" font-size="${height / 3}" text-anchor="middle" dominant-baseline="central">${text}</text></svg>`;
  return sharp({ create: { width, height, channels: 3, background: color } })
    .composite([{ input: Buffer.from(label) }])
    .webp({ quality: 82 })
    .toBuffer();
}

/** The photo's file at the width, and its size once it is in the store */
function stored(file: string, width: number, photo: FixturePhoto, place: number, color: string): Promise<number> {
  return storedOnce(file, () => field(width, heightOf(width, photo), color, String(place)));
}

/**
 * The file's size, once it is in the store: made, written beside it, then moved in whole, as the
 * workers share the store
 */
async function storedOnce(file: string, make: () => Promise<Buffer>): Promise<number> {
  const known = written.get(file);
  if (known !== undefined) return known;
  const contents = await make();
  const target = path.join(e2eStore(), FOLDER, file);
  await mkdir(path.dirname(target), { recursive: true });
  const draft = `${target}.${process.pid}.draft`;
  await writeFile(draft, contents);
  await rename(draft, target);
  written.set(file, contents.length);
  return contents.length;
}

/** A copy's official report (FR-13.4) and what its media row says of it: a PDF has no size */
export type StoredReport = {
  readonly src: string;
  readonly mime: "application/pdf" | "image/webp";
  readonly width: number | null;
  readonly height: number | null;
  readonly bytes: number;
};

/** One blank A4 page, the least a PDF reader opens */
const ONE_PAGE_PDF = [
  "%PDF-1.4",
  "1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj",
  "2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj",
  "3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 595 842]>> endobj",
  "trailer <</Root 1 0 R>>",
  "%%EOF",
].join("\n");

/** The report's sheet as an image, an A4 page at the seed photos' largest width */
const SHEET = { width: 1200, height: 1697 };

/** The official report's file, a PDF or a scan of the sheet, written to the store once */
export async function storedReport(format: "pdf" | "image"): Promise<StoredReport> {
  if (format === "pdf") {
    const bytes = await storedOnce("report.pdf", async () => Buffer.from(ONE_PAGE_PDF));
    return { src: `${SERVED_AT}/report.pdf`, mime: "application/pdf", width: null, height: null, bytes };
  }
  const { width, height } = SHEET;
  const bytes = await storedOnce("report-sheet.webp", () => field(width, height, "#3d4a3d", "Report"));
  return { src: `${SERVED_AT}/report-sheet.webp`, mime: "image/webp", width, height, bytes };
}
