"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CalendarPlus,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Download,
  PenLine,
  RefreshCw,
} from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import CardHeader from "@/components/ui/CardHeader";
import ConfirmModal from "@/components/ui/ConfirmModal";
import CopyButton from "@/components/ui/CopyButton";
import Drawer, { DetailRow, DrawerSection } from "@/components/ui/Drawer";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field from "@/components/ui/Field";
import { PLATFORM_LABELS } from "@/lib/campaignOptions";
import {
  STATUS_LABELS,
  type CalendarEvent,
  type CalendarStatus,
} from "@/lib/calendar/events";
import {
  buildIcs,
  googleCalendarUrl,
  outlookCalendarUrl,
  subscribeLinks,
} from "@/lib/calendar/ics";
import { parseErrorResponse } from "@/utils/error";
import {
  badgeAccent,
  badgeNeutral,
  badgeSuccess,
  badgeWarn,
  buttonDangerSoft,
  buttonGhost,
  buttonLg,
  buttonSecondary,
  buttonSm,
  cardClass,
  iconButton,
  inputSingleClass,
  mutedText,
  textPrimary,
} from "@/utils/styles";

const WEEKDAYS = ["mån", "tis", "ons", "tor", "fre", "lör", "sön"];
const CELL_SLOTS = 3;
const LANE_PX = 30;

const STATUS_BADGE: Record<CalendarStatus, string> = {
  scheduled: badgeWarn,
  live: badgeSuccess,
  published: badgeAccent,
  paused: badgeNeutral,
  ended: badgeNeutral,
  removed: badgeNeutral,
};

const STATUS_DOT: Record<CalendarStatus, string> = {
  scheduled: "bg-amber-500",
  live: "bg-green-500",
  published: "bg-pink-500",
  paused: "bg-gray-400",
  ended: "bg-gray-300",
  removed: "bg-gray-300",
};

const SPAN_STYLE: Record<CalendarStatus, string> = {
  scheduled: "bg-amber-100 text-amber-900",
  live: "bg-green-100 text-green-900",
  published: "bg-pink-100 text-pink-900",
  paused: "bg-gray-100 text-gray-700",
  ended: "bg-gray-100 text-gray-500",
  removed: "bg-gray-100 text-gray-400 line-through",
};

const dateTimeFormat = new Intl.DateTimeFormat("sv-SE", {
  weekday: "short",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});
const dayFormat = new Intl.DateTimeFormat("sv-SE", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const shortDate = new Intl.DateTimeFormat("sv-SE", {
  day: "numeric",
  month: "short",
});
const timeFormat = new Intl.DateTimeFormat("sv-SE", {
  hour: "2-digit",
  minute: "2-digit",
});

const dateTime = (d: Date) => `${shortDate.format(d)} ${timeFormat.format(d)}`;

/** Start and end, with times, for ads; the time of day for posts. */
function eventWhen(e: CalendarEvent) {
  const start = new Date(e.start);
  if (e.kind !== "ad") return timeFormat.format(start);
  if (!e.end) return `Från ${dateTime(start)}`;
  const end = new Date(e.end);
  return start.toDateString() === end.toDateString()
    ? `${dateTime(start)} – ${timeFormat.format(end)}`
    : `${dateTime(start)} – ${dateTime(end)}`;
}

const monthFormat = new Intl.DateTimeFormat("sv-SE", {
  month: "long",
  year: "numeric",
});

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Monday-first weeks covering the month, as local dates. */
function monthGrid(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const monthStart = new Date(year, monthNumber - 1, 1);
  const lead = (monthStart.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const days = Array.from(
    { length: Math.ceil((lead + daysInMonth) / 7) * 7 },
    (_, i) => new Date(year, monthNumber - 1, 1 - lead + i),
  );
  const last = days[days.length - 1];
  return {
    monthStart,
    monthIndex: monthNumber - 1,
    days,
    gridStart: days[0],
    gridEnd: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1),
  };
}

interface DayEntry {
  event: CalendarEvent;
  isStart: boolean;
}

interface Segment {
  event: CalendarEvent;
  col: number;
  span: number;
  lane: number;
  fromBefore: boolean;
  toAfter: boolean;
}

function eventBounds(e: CalendarEvent) {
  const first = startOfDay(new Date(e.start));
  if (e.kind !== "ad" || !e.end) return { first, last: first };
  return { first, last: startOfDay(new Date(new Date(e.end).getTime() - 1)) };
}

const isBand = (e: CalendarEvent) => e.kind === "ad" && e.end !== null;

function assignRows(events: CalendarEvent[]) {
  const ordered = events
    .map((event) => ({ event, ...eventBounds(event) }))
    .sort(
      (a, b) =>
        a.first.getTime() - b.first.getTime() ||
        b.last.getTime() - a.last.getTime() ||
        a.event.id.localeCompare(b.event.id),
    );
  const rowEnds: Date[] = [];
  const rows = new Map<string, number>();
  for (const { event, first, last } of ordered) {
    let row = rowEnds.findIndex((end) => end < first);
    if (row === -1) row = rowEnds.length;
    rowEnds[row] = last;
    rows.set(event.id, row);
  }
  return { ordered: ordered.map((o) => o.event), rows };
}

function weekSegments(
  week: Date[],
  events: CalendarEvent[],
  rows: Map<string, number>,
): Segment[] {
  const weekStart = week[0];
  const weekEnd = week[6];
  const segments: Omit<Segment, "lane">[] = [];
  for (const event of events) {
    const { first, last } = eventBounds(event);
    if (last < weekStart || first > weekEnd) continue;
    const from = first < weekStart ? weekStart : first;
    const to = last > weekEnd ? weekEnd : last;
    const col = week.findIndex((d) => d.getTime() === from.getTime());
    const endCol = week.findIndex((d) => d.getTime() === to.getTime());
    segments.push({
      event,
      col,
      span: endCol - col + 1,
      fromBefore: first < weekStart,
      toAfter: last > weekEnd,
    });
  }
  const used = [
    ...new Set(segments.map((s) => rows.get(s.event.id) ?? 0)),
  ].sort((a, b) => a - b);
  return segments.map((s) => ({
    ...s,
    lane: used.indexOf(rows.get(s.event.id) ?? 0),
  }));
}

function eventDays(e: CalendarEvent, gridStart: Date, gridEnd: Date) {
  const { first, last } = eventBounds(e);
  const days: Date[] = [];
  for (
    let d = first < gridStart ? gridStart : first;
    d <= last && d < gridEnd;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  ) {
    days.push(d);
  }
  return days;
}

function downloadIcs(event: CalendarEvent, name: string, editorUrl: string) {
  const ics = buildIcs([event], { name, editorUrl: () => editorUrl });
  const url = URL.createObjectURL(
    new Blob([ics], { type: "text/calendar;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "kalender.ics";
  link.click();
  URL.revokeObjectURL(url);
}

export default function CalendarView({
  month,
  thisMonth,
  events,
  feedUrl,
  feedName,
  editorBaseUrl,
  canManage,
}: {
  month: string;
  thisMonth: string;
  events: CalendarEvent[];
  feedUrl: string;
  feedName: string;
  editorBaseUrl: string;
  canManage: boolean;
}) {
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [hoveredSpan, setHoveredSpan] = useState<string | null>(null);

  const { monthStart, monthIndex, days, byDay, weeks } = useMemo(() => {
    const grid = monthGrid(month);
    const map = new Map<string, DayEntry[]>();
    const sorted = [...events].sort(
      (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
    );
    for (const event of sorted) {
      const startKey = dayKey(new Date(event.start));
      for (const day of eventDays(event, grid.gridStart, grid.gridEnd)) {
        const key = dayKey(day);
        map.set(key, [
          ...(map.get(key) ?? []),
          { event, isStart: key === startKey },
        ]);
      }
    }
    const { ordered: spans, rows } = assignRows(sorted.filter(isBand));
    const weeks = Array.from({ length: grid.days.length / 7 }, (_, w) => {
      const week = grid.days.slice(w * 7, w * 7 + 7);
      return { days: week, segments: weekSegments(week, spans, rows) };
    });
    return { ...grid, byDay: map, weeks };
  }, [events, month]);

  const todayKey = dayKey(new Date());
  const editorUrl = (e: CalendarEvent) => `${editorBaseUrl}${e.campaignId}`;
  const agendaDays = days.filter(
    (d) =>
      d.getMonth() === monthIndex &&
      (byDay.get(dayKey(d)) ?? []).some((entry) => entry.isStart),
  );

  function openEvent(event: CalendarEvent) {
    setSelectedDay(null);
    setSelected(event);
  }

  function renderChip({ event }: DayEntry) {
    return (
      <button
        key={event.id}
        type="button"
        onClick={() => openEvent(event)}
        title={`${PLATFORM_LABELS[event.platform]}: ${event.campaignTitle}`}
        className="flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left transition hover:bg-gray-100"
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[event.status]}`}
          aria-hidden
        />
        <PlatformIcon platform={event.platform} size="sm" />
        <span className="min-w-0 flex-1 truncate text-gray-900">
          {event.campaignTitle}
        </span>
      </button>
    );
  }

  return (
    <>
      <PageHeader
        title="Kalender"
        action={
          <button
            type="button"
            onClick={() => setSubscribeOpen(true)}
            className={`${buttonSecondary} ${buttonLg}`}
          >
            <CalendarPlus className="h-4 w-4" aria-hidden />
            Prenumerera
          </button>
        }
      />

      <section className={`${cardClass} overflow-hidden text-xs`}>
        <CardHeader
          title={capitalize(monthFormat.format(monthStart))}
          icon={CalendarDays}
          action={
            <>
              {month !== thisMonth && (
                <Link
                  href={`?month=${thisMonth}`}
                  className={`${buttonSecondary} ${buttonSm}`}
                >
                  Idag
                </Link>
              )}
              <Link
                href={`?month=${shiftMonth(month, -1)}`}
                aria-label="Föregående månad"
                className={iconButton}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href={`?month=${shiftMonth(month, 1)}`}
                aria-label="Nästa månad"
                className={iconButton}
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </>
          }
        />

        <div className="hidden sm:block">
          <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50 text-gray-600">
            {WEEKDAYS.map((d) => (
              <div key={d} className="px-3 py-3.5 font-medium">
                {d}
              </div>
            ))}
          </div>
          {weeks.map((week, w) => {
            const lanes = Math.min(
              week.segments.reduce((max, s) => Math.max(max, s.lane + 1), 0),
              CELL_SLOTS - 1,
            );
            return (
              <div
                key={dayKey(week.days[0])}
                className="relative grid grid-cols-7"
              >
                {week.days.map((day, d) => {
                  const key = dayKey(day);
                  const entries = (byDay.get(key) ?? []).filter(
                    (entry) => !isBand(entry.event),
                  );
                  const inMonth = day.getMonth() === monthIndex;
                  const hiddenBands = week.segments.filter(
                    (s) => s.lane >= lanes && s.col <= d && d < s.col + s.span,
                  ).length;
                  const free = CELL_SLOTS - lanes;
                  const total = entries.length + hiddenBands;
                  const shown = total > free ? free - 1 : entries.length;
                  return (
                    <div
                      key={key}
                      className={`h-33 space-y-0.5 overflow-hidden border-gray-200 p-1.5 ${
                        d === 6 ? "" : "border-r"
                      } ${w < weeks.length - 1 ? "border-b" : ""} ${
                        inMonth ? "bg-white" : "bg-gray-50/70"
                      }`}
                    >
                      <div className="px-1.5 pb-0.5">
                        <span
                          className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full tabular-nums ${
                            key === todayKey
                              ? "bg-pink-600 font-semibold text-white"
                              : inMonth
                                ? "text-gray-900"
                                : "text-gray-400"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                      </div>
                      {lanes > 0 && (
                        <div style={{ height: lanes * LANE_PX }} aria-hidden />
                      )}
                      {entries.slice(0, shown).map(renderChip)}
                      {total > shown && (
                        <button
                          type="button"
                          onClick={() => setSelectedDay(day)}
                          className={`w-full rounded-md px-1.5 py-1 text-left font-medium hover:bg-gray-100 ${mutedText}`}
                        >
                          +{total - shown}
                        </button>
                      )}
                    </div>
                  );
                })}
                {lanes > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-8 grid grid-cols-7"
                    style={{ gridAutoRows: `${LANE_PX}px` }}
                  >
                    {week.segments
                      .filter((s) => s.lane < lanes)
                      .map((s) => (
                        <button
                          key={s.event.id}
                          type="button"
                          onClick={() => openEvent(s.event)}
                          onMouseEnter={() => setHoveredSpan(s.event.id)}
                          onMouseLeave={() => setHoveredSpan(null)}
                          onFocus={() => setHoveredSpan(s.event.id)}
                          onBlur={() => setHoveredSpan(null)}
                          title={`${PLATFORM_LABELS[s.event.platform]}: ${s.event.campaignTitle}`}
                          style={{
                            gridColumn: `${s.col + 1} / span ${s.span}`,
                            gridRow: s.lane + 1,
                          }}
                          className={`pointer-events-auto my-0.5 flex min-w-0 items-center gap-1.5 pr-2 text-left font-medium transition ${
                            hoveredSpan === s.event.id ? "brightness-95" : ""
                          } ${
                            SPAN_STYLE[s.event.status]
                          } ${s.fromBefore ? "pl-6" : "ml-1.5 rounded-l-md pl-1.5"} ${
                            s.toAfter ? "" : "mr-1.5 rounded-r-md"
                          }`}
                        >
                          {!s.fromBefore && (
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[s.event.status]}`}
                              aria-hidden
                            />
                          )}
                          <PlatformIcon platform={s.event.platform} size="sm" />
                          <span className="truncate">
                            {s.event.campaignTitle}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="divide-y divide-gray-200 sm:hidden">
          {agendaDays.length === 0 ? (
            <p className={`px-4 py-12 text-center ${mutedText}`}>
              Inget publicerat.
            </p>
          ) : (
            agendaDays.map((day) => (
              <div key={dayKey(day)} className="space-y-1 px-2.5 py-3">
                <p className="px-1.5 font-medium text-gray-900">
                  {capitalize(dayFormat.format(day))}
                </p>
                {(byDay.get(dayKey(day)) ?? [])
                  .filter((entry) => entry.isStart)
                  .map(renderChip)}
              </div>
            ))
          )}
        </div>
      </section>

      {selectedDay && (
        <Drawer
          title={capitalize(dayFormat.format(selectedDay))}
          onClose={() => setSelectedDay(null)}
        >
          <ul
            className={`${cardClass} divide-y divide-gray-200 overflow-hidden`}
          >
            {(byDay.get(dayKey(selectedDay)) ?? []).map(({ event }) => (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => openEvent(event)}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-gray-50"
                >
                  <PlatformIcon platform={event.platform} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${textPrimary}`}>
                      {event.campaignTitle}
                    </span>
                    <span
                      className={`mt-0.5 block truncate tabular-nums ${mutedText}`}
                    >
                      {eventWhen(event)}
                    </span>
                  </span>
                  <span className={STATUS_BADGE[event.status]}>
                    {STATUS_LABELS[event.status]}
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-gray-400"
                    aria-hidden
                  />
                </button>
              </li>
            ))}
          </ul>
        </Drawer>
      )}

      {selected && (
        <EventDrawer
          event={selected}
          editorUrl={editorUrl(selected)}
          calendarName={feedName}
          onClose={() => setSelected(null)}
        />
      )}

      <SubscribeModal
        isOpen={subscribeOpen}
        initialUrl={feedUrl}
        name={feedName}
        canManage={canManage}
        onClose={() => setSubscribeOpen(false)}
      />
    </>
  );
}

function EventDrawer({
  event,
  editorUrl,
  calendarName,
  onClose,
}: {
  event: CalendarEvent;
  editorUrl: string;
  calendarName: string;
  onClose: () => void;
}) {
  const isAd = event.kind === "ad";

  return (
    <Drawer
      title={event.campaignTitle}
      onClose={onClose}
      actions={
        <Link
          href={`/editor/${event.campaignId}`}
          className={`${buttonSecondary} ${buttonSm}`}
        >
          <PenLine className="h-3.5 w-3.5" aria-hidden />
          Öppna kampanj
        </Link>
      }
    >
      <div className={`${cardClass} divide-y divide-gray-200`}>
        <DetailRow label="Status">
          <span className={STATUS_BADGE[event.status]}>
            {STATUS_LABELS[event.status]}
          </span>
        </DetailRow>
        <DetailRow label="Kanal">
          <PlatformIcon platform={event.platform} size="sm" />
          {PLATFORM_LABELS[event.platform]}
        </DetailRow>
        <DetailRow label={isAd ? "Start" : "Publicerad"}>
          <span className="tabular-nums">
            {dateTimeFormat.format(new Date(event.start))}
          </span>
        </DetailRow>
        {isAd && (
          <DetailRow label="Slut">
            <span className="tabular-nums">
              {event.end
                ? dateTimeFormat.format(new Date(event.end))
                : "Tills vidare"}
            </span>
          </DetailRow>
        )}
        {isAd && (
          <DetailRow label="Annonser">
            <span className="tabular-nums">{event.adCount}</span>
          </DetailRow>
        )}
        <DetailRow label="Konto">
          <span className="truncate">{event.accountName}</span>
        </DetailRow>
        {event.permalink && (
          <DetailRow label="Inlägg">
            <a
              href={event.permalink}
              target="_blank"
              rel="noreferrer"
              className={`${buttonGhost} ${buttonSm}`}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              Visa
            </a>
          </DetailRow>
        )}
      </div>

      <DrawerSection title="Lägg till i kalender">
        <div className="grid grid-cols-3 gap-2">
          <a
            href={googleCalendarUrl(event, editorUrl)}
            target="_blank"
            rel="noreferrer"
            className={`${buttonSecondary} ${buttonSm}`}
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden />
            Google
          </a>
          <a
            href={outlookCalendarUrl(event, editorUrl)}
            target="_blank"
            rel="noreferrer"
            className={`${buttonSecondary} ${buttonSm}`}
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden />
            Outlook
          </a>
          <button
            type="button"
            onClick={() => downloadIcs(event, calendarName, editorUrl)}
            className={`${buttonSecondary} ${buttonSm}`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            iCal
          </button>
        </div>
      </DrawerSection>
    </Drawer>
  );
}

function SubscribeModal({
  isOpen,
  initialUrl,
  name,
  canManage,
  onClose,
}: {
  isOpen: boolean;
  initialUrl: string;
  name: string;
  canManage: boolean;
  onClose: () => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [error, setError] = useState("");
  const links = subscribeLinks(url, name);

  async function rotate() {
    setRotating(true);
    setError("");
    try {
      const res = await fetch("/api/workspace/calendar/feed", {
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(
          await parseErrorResponse(res, "Det gick inte att byta länken"),
        );
      }
      const data: { url: string } = await res.json();
      setUrl(data.url);
      setConfirmRotate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte byta länken");
    } finally {
      setRotating(false);
    }
  }

  const appLink = `${buttonSecondary} ${buttonSm} flex-1`;

  return (
    <>
      <ConfirmModal
        isOpen={isOpen && !confirmRotate}
        variant="primary"
        title="Prenumerera på kalendern"
        confirmText="Klar"
        cancelText=""
        onConfirm={onClose}
        onClose={onClose}
      >
        <div className="flex gap-2">
          <a href={links.apple} className={appLink}>
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden />
            Apple
          </a>
          <a
            href={links.google}
            target="_blank"
            rel="noreferrer"
            className={appLink}
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden />
            Google
          </a>
          <a
            href={links.outlook}
            target="_blank"
            rel="noreferrer"
            className={appLink}
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden />
            Outlook
          </a>
        </div>

        <Field
          label="Länk"
          htmlFor="calendar-feed-url"
          aside={
            canManage ? (
              <button
                type="button"
                onClick={() => setConfirmRotate(true)}
                className={`${buttonDangerSoft} ${buttonSm}`}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                Byt länk
              </button>
            ) : undefined
          }
        >
          <div className="flex gap-2">
            <input
              id="calendar-feed-url"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
              className={`${inputSingleClass} font-mono`}
            />
            <CopyButton text={url} />
          </div>
        </Field>

        <ErrorMessage message={error} />
      </ConfirmModal>

      <ConfirmModal
        isOpen={isOpen && confirmRotate}
        title="Byt kalenderlänk?"
        description="Kalendrar som använder den gamla länken slutar uppdateras."
        confirmText="Byt länk"
        pending={rotating}
        onConfirm={rotate}
        onClose={() => setConfirmRotate(false)}
      >
        <ErrorMessage message={error} />
      </ConfirmModal>
    </>
  );
}
