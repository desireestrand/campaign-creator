export const pageClass = "min-h-screen bg-gray-50";
export const containerClass = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8";
export const mainSpacing = "space-y-8 py-8 sm:space-y-10 sm:py-12";
export const cardClass = "rounded-xl border border-gray-200 bg-white";
export const cardPad = "p-5 sm:p-8";

export const pageTitle = "text-2xl font-bold tracking-tight text-gray-900";
export const sectionTitle = "text-base font-semibold text-gray-900";

const badgeBase =
  "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium";
export const badgeOwner = `${badgeBase} bg-pink-50 text-pink-700`;
export const badgeNeutral = `${badgeBase} bg-gray-100 text-gray-600`;
export const badgeWarn = `${badgeBase} bg-amber-50 text-amber-800`;
export const badgeDark = `${badgeBase} bg-gray-900 text-white`;

export const mutedText = "text-gray-500";
export const subtleText = "text-gray-400";
export const accentText = "text-pink-600";
export const linkClass = "rounded font-medium text-pink-600 hover:underline";

export const labelClass = "mb-2 block text-sm font-medium text-gray-800";
export const hintClass = `mt-2 text-xs ${subtleText}`;
export const inputClass =
  "w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-pink-600 focus:outline-none focus:ring-1 focus:ring-pink-600 disabled:opacity-60";

const buttonBase =
  "inline-flex select-none items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0";

export const buttonPrimary = `${buttonBase} border-pink-600 bg-pink-600 text-white hover:border-pink-700 hover:bg-pink-700 active:bg-pink-800`;
export const buttonSecondary = `${buttonBase} border-gray-300 bg-white text-gray-800 hover:border-gray-400 hover:bg-gray-50 active:bg-gray-100`;
export const buttonGhost = `${buttonBase} border-transparent bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-black active:bg-gray-300`;
export const buttonDanger = `${buttonBase} border-red-600 bg-red-600 text-white hover:border-red-700 hover:bg-red-700 active:bg-red-800`;
export const buttonDangerSoft = `${buttonBase} border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 active:bg-red-200`;
export const buttonSm = "px-3 py-1.5 text-xs";
