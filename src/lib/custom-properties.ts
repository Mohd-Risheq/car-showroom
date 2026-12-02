import type { CSSProperties } from "react";

// A style attribute of custom properties, which React writes as given and its types don't name: a
// component hands its stylesheet what only it knows, such as where on a drawing a plate sits or the
// ids of the patterns it drew, and the stylesheet does the rest (inspection.css). Values are layout
// and references, never design values, which stay tokens (D-038).

export function customProperties(values: Readonly<Record<`--${string}`, string>>): CSSProperties {
  return values as CSSProperties;
}
