"use client";

import { Fragment, type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FILLED_CHIP } from "@/components/ui/chip-classes";
import { CheckIcon } from "@/components/ui/icons/check";
import { CopyIcon } from "@/components/ui/icons/copy";
import { InfoIcon } from "@/components/ui/icons/info";
import { cn } from "@/lib/class-names";
import type { ContactWords, SiteContactWords } from "./contact-store";

// FR-25.5 and BR-14: in a demo nothing leaves the site, so a contact control shows what it would do
// instead. A message shows as the chat shows it once sent, in a bubble with the chat's tail on its
// end side, on the page's ground, its address free to wrap after a slash or a hyphen, and Copy
// message puts it on the clipboard. Call shows the showroom's number, masked (Q-12), tagged as the
// demo's. Each says what the live site does.

/** How long a copy button says it copied */
const COPIED_MS = 2000;

/** An address in a message: BR-13's templates end with the page's, on plain http in a local build */
const ADDRESS = /^https?:\/\/\S+$/;

type MessagePreviewProps = {
  message: string;
  words: Pick<ContactWords, "copyMessage" | "copied" | "contactPreview">;
};

export function MessagePreview({ message, words }: MessagePreviewProps) {
  return (
    <div className="flex flex-col items-start gap-5">
      <div className="-mx-page flex justify-end self-stretch bg-bg px-page py-5">
        <p className="contact-bubble type-body whitespace-pre-line">
          {message.split("\n").map((line, index) => (
            // The lines never move, so their places are their keys
            <Fragment key={index}>
              {index > 0 ? "\n" : null}
              {ADDRESS.test(line) ? <Address url={line} /> : line}
            </Fragment>
          ))}
        </p>
      </div>
      <CopyButton text={message} label={words.copyMessage} copied={words.copied} variant="secondary" />
      <Note>{words.contactPreview}</Note>
    </div>
  );
}

type CallPreviewProps = { words: Pick<SiteContactWords, "number" | "demoTag" | "callPreview"> };

export function CallPreview({ words }: CallPreviewProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="flex flex-wrap items-center gap-3 type-lead">
        <bdi dir="ltr" className="figures">
          {words.number}
        </bdi>
        <span className={cn(FILLED_CHIP, "type-small")}>{words.demoTag}</span>
      </p>
      <Note>{words.callPreview}</Note>
    </div>
  );
}

/** The page's address, left to right, which may wrap after a slash or a hyphen, but not inside "//" */
function Address({ url }: { url: string }) {
  const parts = url.split(/(?<=[/-])(?!\/)/);
  return (
    <bdi dir="ltr" className="contact-address">
      {parts.map((part, index) => (
        // The parts never move, so their places are their keys
        <Fragment key={index}>
          {index > 0 ? <wbr /> : null}
          {part}
        </Fragment>
      ))}
    </bdi>
  );
}

type CopyButtonProps = {
  text: string;
  label: string;
  /** common.copied, which the button says for a while once the text is on the clipboard */
  copied: string;
  /** An outline button on its own, a quiet one beside what it copies */
  variant: "secondary" | "quiet";
};

/** Copies the text, then says so in its own words for COPIED_MS, which a screen reader hears */
export function CopyButton({ text, label, copied, variant }: CopyButtonProps) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [done]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
    } catch {
      // No clipboard, or no leave to write to it: the button says nothing
    }
  }

  return (
    <Button variant={variant} icon={done ? <CheckIcon /> : <CopyIcon />} onClick={() => void copy()}>
      <span aria-live="polite">{done ? copied : label}</span>
    </Button>
  );
}

/** What the live site does in the preview's place */
function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 type-small text-muted">
      <InfoIcon aria-hidden="true" className="size-icon shrink-0" />
      <span className="text-balance">{children}</span>
    </p>
  );
}
