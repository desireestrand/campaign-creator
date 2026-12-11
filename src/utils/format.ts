export function formatDate(value: string | Date) {
  return new Date(value).toLocaleDateString("sv-SE");
}

const numberFormat = new Intl.NumberFormat("sv-SE");

export function formatNumber(value: number) {
  return numberFormat.format(value);
}

const monthFormat = new Intl.DateTimeFormat("sv-SE", {
  month: "long",
  year: "numeric",
  timeZone: "Europe/Stockholm",
});

export function formatMonth(value: string | Date) {
  return monthFormat.format(new Date(value));
}

const dayMonthFormat = new Intl.DateTimeFormat("sv-SE", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Stockholm",
});

export function formatDayMonth(value: string | Date) {
  return dayMonthFormat.format(new Date(value));
}
