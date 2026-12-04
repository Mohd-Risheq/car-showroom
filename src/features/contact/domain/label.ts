// DESIGN §5.8: on a narrow phone the action bar's Push to Start takes its label on two lines (B5,
// D-047). The words part where the longer line comes out shortest, the earlier break where two tie,
// so "Message on WhatsApp" reads "Message on" over "WhatsApp" and "راسلنا على واتساب" keeps على
// with its noun, "راسلنا" over "على واتساب". Words part at a space alone: a no-break space holds its
// words together. A label of one word stays whole.

/** The label's two lines, or the label alone where it is one word */
export function labelLines(label: string): readonly [string] | readonly [string, string] {
  const words = label.split(" ");
  let best: readonly [string, string] | null = null;
  for (let at = 1; at < words.length; at += 1) {
    const lines = [words.slice(0, at).join(" "), words.slice(at).join(" ")] as const;
    if (best === null || longest(lines) < longest(best)) best = lines;
  }
  return best ?? [label];
}

const longest = (lines: readonly string[]) => Math.max(...lines.map((line) => line.length));
