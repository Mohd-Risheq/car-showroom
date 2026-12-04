"use client";

import { type ReactNode, useId, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { CHOICE_CHIP } from "@/components/ui/chip-classes";
import { type Input, inputOfClick } from "@/components/ui/dialog-input";
import { Figures } from "@/components/ui/figures";
import { CheckIcon } from "@/components/ui/icons/check";
import { WhatsappLogoIcon } from "@/components/ui/icons/whatsapp-logo";
import { track } from "@/lib/analytics/track";
import { cn } from "@/lib/class-names";
import { type AmmanClock, addDays, ammanDate } from "@/lib/format/calendar";
import {
  formatDayOfMonth,
  formatMinute,
  formatMonth,
  formatMonthYear,
  formatShortDay,
  formatSlot,
  formatWeekdayDate,
} from "@/lib/format/dates";
import { type ViewingDay, viewingDays } from "@/lib/hours/slots";
import type { AppLocale } from "@/lib/i18n/locales";
import { fillSlots } from "@/lib/i18n/slot";
import { whatsappHref } from "../domain/links";
import { composeMessage } from "../domain/message";
import type { CarContactSheet, ContactWords } from "./contact-store";

// FR-25.4: the viewing request. The visitor picks one of the next 7 open days, then one of its
// 1-hour slots inside the opening hours (BR-32, slots.ts), each a row of choice chips, the chosen one
// filled in --ink with a tick. Nothing is chosen at first, and a day's times show once it is. The
// days are those of the moment the overlay opened, today's and tomorrow's tagged so, the months they
// fall in beside them. The choice is read back as the message will say it, which a screen reader
// hears, and Send then opens WhatsApp with the message written with the slot (BR-13), or in a demo
// shows it (BR-14). With no open day in reach, it says so.

/** The visitor's choice: a day, then one of its slots */
export type Choice = { readonly date: string | null; readonly slot: AmmanClock | null };

export const NO_CHOICE: Choice = { date: null, slot: null };

type ViewingPickerProps = {
  sheet: CarContactSheet;
  /** When the overlay opened */
  at: Date;
  choice: Choice;
  onChoose: (choice: Choice) => void;
  /** A demo's Send: the message's preview */
  onPreview: (message: string) => void;
  /** A live Send, which leaves for WhatsApp, by the input that pressed it */
  onLeave: (input: Input) => void;
};

export function ViewingPicker({ sheet, at, choice, onChoose, onPreview, onLeave }: ViewingPickerProps) {
  const { locale, words } = sheet;
  const days = useMemo(() => viewingDays(sheet.viewing.opening, at), [sheet.viewing.opening, at]);
  const name = useId();
  const first = days[0];
  const last = days.at(-1);
  if (first === undefined || last === undefined) return <p className="type-body text-muted">{words.none}</p>;

  const today = ammanDate(at);
  const day = days.find(({ date }) => date === choice.date);
  const { slot } = choice;
  const message =
    slot === null
      ? null
      : composeMessage(sheet.viewing.frame, { ...sheet.viewing.values, slot: formatSlot(slot, locale) });

  return (
    <div className="flex flex-col gap-6">
      <Choices legend={words.day} aside={monthsOf(first, last, locale, words.range)}>
        {days.map(({ date }) => (
          <ChoiceChip
            key={date}
            name={`${name}-day`}
            chosen={date === choice.date}
            onChoose={() => onChoose({ date, slot: null })}
          >
            <DayLabel date={date} today={today} locale={locale} words={words} />
          </ChoiceChip>
        ))}
      </Choices>
      {day ? (
        <Choices legend={words.time} aside={formatWeekdayDate(day.date, locale)}>
          {day.slots.map((start) => (
            <ChoiceChip
              key={`${start.date} ${start.minute}`}
              name={`${name}-time`}
              chosen={slot !== null && slot.date === start.date && slot.minute === start.minute}
              onChoose={() => onChoose({ date: day.date, slot: start })}
            >
              <Figures>{formatMinute(start.minute)}</Figures>
            </ChoiceChip>
          ))}
        </Choices>
      ) : null}
      <div className="flex flex-col gap-3">
        <p aria-live="polite" className="min-h-lh type-body">
          {slot === null ? null : formatSlot(slot, locale)}
        </p>
        <Send sheet={sheet} message={message} onPreview={onPreview} onLeave={onLeave} />
      </div>
    </div>
  );
}

/** A set of choice chips under its legend, with what the legend's aside says on its end */
function Choices({ legend, aside, children }: { legend: string; aside: ReactNode; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="float-start flex w-full items-baseline justify-between gap-4 pb-3">
        <span className="font-medium text-muted">{legend}</span>
        <span className="type-small text-muted">{aside}</span>
      </legend>
      <div className="clear-both flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

type ChoiceChipProps = { name: string; chosen: boolean; onChoose: () => void; children: ReactNode };

/** A radio, its label the chip, ticked while chosen */
function ChoiceChip({ name, chosen, onChoose, children }: ChoiceChipProps) {
  return (
    <label className={CHOICE_CHIP}>
      <input type="radio" name={name} checked={chosen} onChange={onChoose} className="sr-only" />
      {chosen ? <CheckIcon aria-hidden="true" className="size-icon shrink-0" /> : null}
      {children}
    </label>
  );
}

type DayLabelProps = {
  date: string;
  today: string;
  locale: AppLocale;
  words: Pick<ContactWords, "today" | "tomorrow">;
};

/** A day in short, today or tomorrow in its weekday's place, its month for a screen reader */
function DayLabel({ date, today, locale, words }: DayLabelProps) {
  const tag = tagOf(date, today, words);
  return (
    <span>
      {tag === null ? (
        formatShortDay(date, locale)
      ) : (
        <>
          <span className="capitalize">{tag}</span> {formatDayOfMonth(date, locale)}
        </>
      )}
      <span className="sr-only"> {formatMonth(date, locale)}</span>
    </span>
  );
}

/** Today's word, or tomorrow's, for those dates */
function tagOf(date: string, today: string, words: Pick<ContactWords, "today" | "tomorrow">): string | null {
  if (date === today) return words.today;
  if (date === addDays(today, 1)) return words.tomorrow;
  return null;
}

/** The months from the first day to the last: one, or the two as a range (format.range) */
function monthsOf(first: ViewingDay, last: ViewingDay, locale: AppLocale, range: string): ReactNode {
  const from = formatMonthYear(first.date, locale);
  const to = formatMonthYear(last.date, locale);
  return from === to ? from : fillSlots(range, [from, to]);
}

type SendProps = Pick<ViewingPickerProps, "sheet" | "onPreview" | "onLeave"> & {
  /** The message, once a slot is chosen */
  message: string | null;
};

/**
 * Send: inert until a slot is chosen, then the link that opens WhatsApp with the message, or in a
 * demo the button that shows it. Either counts the request (FR-25.7, D-053).
 */
function Send({ sheet, message, onPreview, onLeave }: SendProps) {
  const label = sheet.words.send;
  const icon = <WhatsappLogoIcon />;
  // A label that wraps, as the English one does in a narrow sheet, takes two even lines
  const classes = "h-auto min-h-11 w-full px-4 py-2 whitespace-normal text-balance";
  if (message === null) {
    return (
      <Button variant="secondary" icon={icon} disabled data-contact-row="send" className={classes}>
        {label}
      </Button>
    );
  }
  if (sheet.whatsapp === null) {
    return (
      <Button
        variant="secondary"
        icon={icon}
        data-contact-row="send"
        className={classes}
        onClick={() => {
          track("contact_viewing", sheet.car);
          onPreview(message);
        }}
      >
        {label}
      </Button>
    );
  }
  return (
    <a
      href={whatsappHref(sheet.whatsapp, message)}
      rel="noreferrer"
      data-contact-row="send"
      className={cn(buttonClasses({ variant: "secondary" }), classes)}
      onClick={(event) => {
        track("contact_viewing", sheet.car);
        onLeave(inputOfClick(event.nativeEvent));
      }}
    >
      <span
        aria-hidden="true"
        className="flex size-icon shrink-0 items-center justify-center text-(length:--spacing-icon)"
      >
        {icon}
      </span>
      {label}
    </a>
  );
}
