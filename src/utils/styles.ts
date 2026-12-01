export const containerClass = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";
export const mainSpacing = "space-y-6 py-6 sm:py-8";

export const pageTitle =
  "text-xl font-bold tracking-tight text-gray-900 sm:text-2xl";
export const sectionTitle = "text-base font-semibold text-gray-900";

export const mutedText = "text-gray-500";
// gray-500: gray-400 is below WCAG AA contrast (4.5:1) for small text.
export const subtleText = "text-gray-500";

export const textPrimary = "font-semibold text-gray-900";
export const textData = "tabular-nums text-gray-900";
export const textMeta = `tabular-nums ${subtleText}`;
export const accentText = "text-pink-600";

export const activeValue = `font-mono font-medium ${accentText}`;
export const linkClass =
  "font-medium text-pink-700 hover:text-pink-800 hover:underline";

export const cardClass = "rounded-xl border border-gray-200 bg-white";
export const cardHeader =
  "flex h-14 items-center justify-between gap-4 border-b border-gray-200 px-6";
export const cardHeaderTitle = "text-sm font-semibold text-gray-900";
export const cardFooter =
  "flex items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-6 py-3.5";

export const cardIcon =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-pink-100 bg-pink-50 text-pink-600";
export const iconTile =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-pink-100 bg-pink-50 text-pink-600";

export const fieldLabel = "block text-xs font-medium text-gray-700";

export const inputClass =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 transition focus:border-pink-600 focus:outline-none focus:ring-1 focus:ring-pink-600 disabled:bg-gray-50 disabled:text-gray-500";
export const inputSingleClass = `${inputClass} h-9`;

const buttonBase =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-600 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50";

export const buttonPrimary = `${buttonBase} h-9 bg-pink-600 px-3.5 text-xs text-white hover:bg-pink-700`;
export const buttonSecondary = `${buttonBase} h-9 border border-gray-200 bg-white px-3.5 text-xs text-gray-700 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900`;
export const buttonGhost = `${buttonBase} h-9 px-3 text-xs text-gray-600 hover:bg-gray-100 hover:text-gray-900`;
export const buttonDanger = `${buttonBase} h-9 bg-red-600 px-3.5 text-xs text-white hover:bg-red-700`;
export const buttonDangerSoft = `${buttonBase} h-9 border border-red-200 bg-red-50 px-3.5 text-xs text-red-700 hover:bg-red-100`;
export const buttonSm = "!h-8 !px-3 !text-xs";
export const buttonLg = "!h-10 !px-4 !text-sm";
export const iconButton = `${buttonBase} h-8 w-8 text-gray-500 hover:bg-gray-100 hover:text-gray-900`;

export const pillBase =
  "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium";
export const badgeNeutral = `${pillBase} border border-gray-200 bg-gray-50 text-gray-600`;
export const badgeOwner = `${pillBase} border border-pink-100 bg-pink-50 text-pink-700`;
export const badgeSuccess = `${pillBase} border border-green-100 bg-green-50 text-green-700`;
export const badgeWarn = `${pillBase} border border-amber-100 bg-amber-50 text-amber-800`;
export const badgeDanger = `${pillBase} border border-red-100 bg-red-50 text-red-700`;
export const countBadge =
  "inline-flex items-center justify-center rounded-full bg-pink-600 px-2 py-0.5 text-xs font-medium tabular-nums text-white";
export const codePillClass =
  "inline-flex shrink-0 items-center rounded-md border border-pink-100 bg-pink-50 px-2 py-0.5 font-mono text-xs font-semibold text-pink-700";
