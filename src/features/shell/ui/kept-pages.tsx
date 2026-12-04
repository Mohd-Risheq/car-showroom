"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect } from "react";

// D-049 and D-054: a client navigation keeps the page it leaves in the document, out of sight, for
// the way back (React's Activity). A car page's running panel and action bar hold the header and
// room in the page's scrolling for their page alone (globals.css, contact.css), so the shell marks
// every one whose page is out of sight away, and clears the mark of each on the page shown. It does
// so as each page commits, and as a holder comes into the shell's main, both before the next paint:
// React draws a page a link left before its content hydrated anew out of sight, in place of the
// server's markup. The shell marks them, not they: React runs no effect in a page it keeps out of
// sight. The server's markup carries no mark, so they count without JavaScript too.

/** What holds the header or room in the page's scrolling for its page alone */
const HOLDERS = "[data-sticky-contact], [data-action-bar]";

/** A page's root, a child of the shell's main */
const PAGE = "#content > *";

export function KeptPages() {
  // From the layout's first commit, before any link can be followed. It watches what comes into the
  // main alone, never an attribute, so its own marks don't wake it.
  useLayoutEffect(() => {
    const main = document.getElementById("content");
    if (main === null) return;
    const arrivals = new MutationObserver((records) => {
      if (records.some((record) => Array.from(record.addedNodes).some(holdsHolder))) markKeptPages();
    });
    arrivals.observe(main, { childList: true, subtree: true });
    return () => arrivals.disconnect();
  }, []);

  return (
    <Suspense fallback={null}>
      <MarkOnPageChange />
    </Suspense>
  );
}

function MarkOnPageChange() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useLayoutEffect(() => markKeptPages(), [pathname, search]);
  return null;
}

/** Whether a node that came into the document is a holder or holds one */
function holdsHolder(node: Node): boolean {
  return node instanceof Element && (node.matches(HOLDERS) || node.querySelector(HOLDERS) !== null);
}

/**
 * Marks each holder away whose page React hides, as it hides a page it keeps, and clears the mark of
 * each on the page shown. Every page is read before a mark is written, so they are laid out once.
 */
function markKeptPages() {
  const holders = Array.from(document.querySelectorAll(HOLDERS), (holder) => ({ holder, away: !pageShown(holder) }));
  for (const { holder, away } of holders) holder.toggleAttribute("data-away", away);
}

/** Whether the page an element sits in is drawn; one outside any page counts as shown */
function pageShown(element: Element): boolean {
  const page = element.parentElement?.closest(PAGE);
  return !page || page.getClientRects().length > 0;
}
