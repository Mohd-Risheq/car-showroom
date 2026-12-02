// An SVG path's d as polygons, for tests of the car drawings (drawings.test.ts): each curve
// flattened to straight segments, one polygon a subpath, and whether a point is inside them by the
// even-odd rule, as the drawings fill and clip their panels. It reads what the drawings are written
// in, absolute moves, lines, cubic curves and closes, and throws on any other command or a number
// missing, so a drawing written otherwise fails its tests for that reason and no other.

export type Polygon = Array<readonly [x: number, y: number]>;

const TOKEN = /[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;

/** The path's subpaths as polygons, each curve in as many straight segments */
export function flatten(d: string, segments = 16): Polygon[] {
  const tokens = d.match(TOKEN) ?? [];
  const polygons: Polygon[] = [];
  let current: Polygon = [];
  let [x, y, startX, startY] = [0, 0, 0, 0];
  let command = "";
  let at = 0;
  const number = () => {
    const value = Number(tokens[at++]);
    if (!Number.isFinite(value)) throw new Error(`A number missing in ${d}`);
    return value;
  };
  const point = () => [number(), number()] as const;
  const close = () => {
    if (current.length > 0) polygons.push(current);
    current = [];
  };
  while (at < tokens.length) {
    const token = tokens[at] ?? "";
    if (/[A-Za-z]/.test(token)) {
      command = token;
      at++;
    }
    switch (command) {
      case "M":
        close();
        [x, y] = point();
        [startX, startY] = [x, y];
        current = [[x, y]];
        // The pairs after a move's are lines
        command = "L";
        break;
      case "L":
        [x, y] = point();
        current.push([x, y]);
        break;
      case "C": {
        const [first, second, end] = [point(), point(), point()];
        for (let step = 1; step <= segments; step++) {
          const t = step / segments;
          const u = 1 - t;
          current.push([
            u ** 3 * x + 3 * u * u * t * first[0] + 3 * u * t * t * second[0] + t ** 3 * end[0],
            u ** 3 * y + 3 * u * u * t * first[1] + 3 * u * t * t * second[1] + t ** 3 * end[1],
          ]);
        }
        [x, y] = end;
        break;
      }
      case "Z":
        close();
        [x, y] = [startX, startY];
        // A number after a close has no command to belong to
        command = "";
        break;
      default:
        throw new Error(`A path command the drawings aren't written in: "${command}" in ${d}`);
    }
  }
  close();
  return polygons;
}

/** Whether the point is inside the polygons by the even-odd rule */
export function insideEvenOdd([px, py]: readonly [number, number], polygons: readonly Polygon[]): boolean {
  let inside = false;
  for (const polygon of polygons) {
    polygon.forEach(([x1, y1], index) => {
      const [x2, y2] = polygon[(index + 1) % polygon.length] ?? [x1, y1];
      if (y1 > py !== y2 > py && x1 + ((py - y1) * (x2 - x1)) / (y2 - y1) > px) inside = !inside;
    });
  }
  return inside;
}

/** The polygons' bounding box: left, top, width and height */
export function boundsOf(polygons: readonly Polygon[]): readonly [number, number, number, number] {
  const points = polygons.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return [left, top, Math.max(...xs) - left, Math.max(...ys) - top];
}
