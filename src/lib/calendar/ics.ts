import {
  eventDetails,
  eventRange,
  eventTitle,
  type CalendarEvent,
} from "./events";

const encoder = new TextEncoder();

const escapeText = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

export const icsDate = (date: Date) =>
  date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function fold(line: string) {
  const parts: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      octets = 0;
    }
    current += char;
    octets += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function buildIcs(
  events: CalendarEvent[],
  {
    name,
    editorUrl,
    now = new Date(),
  }: { name: string; editorUrl: (e: CalendarEvent) => string; now?: Date },
) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Flöda//Kalender//SV",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    ...events.flatMap((e) => {
      const { start, end } = eventRange(e);
      return [
        "BEGIN:VEVENT",
        `UID:${e.id}@floda`,
        `DTSTAMP:${icsDate(now)}`,
        `DTSTART:${icsDate(start)}`,
        `DTEND:${icsDate(end)}`,
        `SUMMARY:${escapeText(eventTitle(e))}`,
        `DESCRIPTION:${escapeText(eventDetails(e, editorUrl(e)))}`,
        `URL:${editorUrl(e)}`,
        e.status === "removed" ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
        "TRANSP:TRANSPARENT",
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

export function googleCalendarUrl(e: CalendarEvent, editorUrl: string) {
  const { start, end } = eventRange(e);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: eventTitle(e),
    dates: `${icsDate(start)}/${icsDate(end)}`,
    details: eventDetails(e, editorUrl),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function outlookCalendarUrl(e: CalendarEvent, editorUrl: string) {
  const { start, end } = eventRange(e);
  const params = new URLSearchParams({
    rru: "addevent",
    subject: eventTitle(e),
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body: eventDetails(e, editorUrl),
  });
  return `https://outlook.office.com/calendar/0/action/compose?${params}`;
}

export function subscribeLinks(feedUrl: string, name: string) {
  const webcal = feedUrl.replace(/^https?:\/\//, "webcal://");
  return {
    apple: webcal,
    google: `https://calendar.google.com/calendar/r?${new URLSearchParams({ cid: webcal })}`,
    outlook: `https://outlook.office.com/calendar/0/addfromweb?${new URLSearchParams({ url: feedUrl, name })}`,
  };
}
