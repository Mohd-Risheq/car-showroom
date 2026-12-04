"use client";

import { useMemo } from "react";
import { encodeQr, type QrCode } from "@/lib/qr";

// FR-25.3: on a desktop, More ways carries Push to Start's WhatsApp link as a QR code, so the chat
// can go on on a phone. Its own chunk, with the encoder, which only a desktop's More ways loads
// (more-ways.tsx). The modules are the page's ground on an --ink ground of their own, the quiet zone
// in it too, so the code reads dark on light, as a scanner expects, in the dark theme. A link too
// long for any code shows none.

export type ContactQrProps = {
  /** The WhatsApp link */
  link: string;
  /** contact.qr */
  caption: string;
};

export function ContactQr({ link, caption }: ContactQrProps) {
  const code = useMemo(() => codeOf(link), [link]);
  if (code === null) return null;
  return (
    <figure className="flex items-center gap-5 pt-5">
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${code.size} ${code.size}`}
        shapeRendering="crispEdges"
        className="size-46 shrink-0"
      >
        <rect width={code.size} height={code.size} className="fill-ink" />
        <path d={code.path} className="fill-bg" />
      </svg>
      <figcaption className="type-small text-muted">{caption}</figcaption>
    </figure>
  );
}

/** The link's code, none where it is too long for one */
function codeOf(link: string): QrCode | null {
  try {
    return encodeQr(link);
  } catch {
    return null;
  }
}
