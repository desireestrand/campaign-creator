export type ProfileSource = "website";

export type ColorRole =
  | "primary"
  | "secondary"
  | "accent"
  | "background"
  | "text"
  | "buttonText"
  | "other";

export type FontRole = "heading" | "body" | "other";

export type ProfileColor = {
  hex: string;
  role: ColorRole;
  prominence: number;
};

export type ProfileFont = {
  family: string;
  role: FontRole;
  srcUrl: string | null;
};

export type ProfileFontSizes = {
  general: number | null;
  heading: number | null;
  button: number | null;
  form: number | null;
};

export type ProfileLineHeights = {
  general: number | null;
  heading: number | null;
};

export type LogoKind =
  | "og-image"
  | "svg-inline"
  | "apple-touch-icon"
  | "icon"
  | "img"
  | "css-background";

export type LogoTone = "light" | "dark" | "unknown";

export type ProfileLogo = {
  url: string;
  kind: LogoKind;
  tone: LogoTone;
};

export type SiteSignals = {
  gtmId: string | null;
  metaPixelId: string | null;
  language: string | null;
  country: string | null;
  currency: string | null;
  timezone: string | null;
};

export type PageTextContext = {
  title: string | null;
  metaDescription: string | null;
  headings: string[];
  bodyExcerpt: string;
  socialLinks: string[];
};

export type BrandExtraction = {
  source: ProfileSource;
  sourceRef: string;
  colors: ProfileColor[];
  fonts: ProfileFont[];
  logos: ProfileLogo[];
  site: SiteSignals;
  textContext: PageTextContext;
};
