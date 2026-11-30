/**
 * Product Slider configuration — shared by the dashboard (browser), the
 * server (save/load) and the live preview.
 *
 * The same object is saved:
 *   1. in our database (Prisma `SliderConfig` table), and
 *   2. as an app-data metafield (JSON) that the storefront Liquid reads.
 * So the property names here are also used in
 * extensions/product-slider/blocks/product_slider.liquid — keep them in sync.
 */

export type CardLayout = "plain" | "bordered" | "elevated";
export type ImageRatio = "square" | "portrait" | "landscape" | "natural";
export type ImageFit = "contain" | "cover";
export type TextAlign = "left" | "center";
export type FontFamily = "theme" | "sans" | "serif";
export type SliderLayout = "multiple" | "single";
export type CardStyle = "classic" | "horizontal" | "overlay";
export type ArrowStyle = "header" | "sides";
export type PaginationStyle = "dots" | "bar";
export type ButtonStyle = "filled" | "outline";

export interface SliderConfig {
  // General
  heading: string;
  subheading: string;
  productsToShow: number;
  sliderLayout: SliderLayout; // multiple products per view, or one big slide
  cardStyle: CardStyle; // card template
  cardLayout: CardLayout; // card frame: none / border / shadow
  // Product display
  showImage: boolean;
  showTitle: boolean;
  showPrice: boolean;
  showVendor: boolean;
  showAddToCart: boolean;
  showBadges: boolean; // "-20%" / "Sold out" badge on the image
  showStock: boolean; // "In stock" / "Out of stock" label
  buttonText: string;
  buttonStyle: ButtonStyle;
  imageRatio: ImageRatio;
  imageFit: ImageFit;
  // Slider behavior
  autoplay: boolean;
  autoplaySpeed: number; // seconds
  loop: boolean;
  showArrows: boolean;
  arrowStyle: ArrowStyle;
  showDots: boolean;
  paginationStyle: PaginationStyle;
  swipe: boolean;
  slidesToScroll: number; // 0 = one full page
  // Design
  useThemeColors: boolean;
  backgroundColor: string;
  cardBgColor: string;
  headingColor: string;
  titleColor: string;
  priceColor: string;
  buttonBgColor: string;
  buttonTextColor: string;
  borderRadius: number; // px
  cardGap: number; // px
  sectionPadding: number; // px (top and bottom)
  headingSize: number; // px
  titleSize: number; // px
  textAlign: TextAlign;
  fontFamily: FontFamily;
  // Responsive
  perRowDesktop: number;
  perRowTablet: number;
  perRowMobile: number;
}

/** Max products a merchant can select (Liquid loops show max 50 references). */
export const MAX_PRODUCTS = 24;

export const DEFAULT_CONFIG: SliderConfig = {
  heading: "Featured products",
  subheading: "",
  productsToShow: 8,
  sliderLayout: "multiple",
  cardStyle: "classic",
  cardLayout: "plain",
  showImage: true,
  showTitle: true,
  showPrice: true,
  showVendor: false,
  showAddToCart: true,
  showBadges: true,
  showStock: false,
  buttonText: "Add to cart",
  buttonStyle: "outline",
  imageRatio: "square",
  imageFit: "contain",
  autoplay: false,
  autoplaySpeed: 5,
  loop: false,
  showArrows: true,
  arrowStyle: "header",
  showDots: false,
  paginationStyle: "dots",
  swipe: true,
  slidesToScroll: 1,
  useThemeColors: true,
  backgroundColor: "#ffffff",
  cardBgColor: "#ffffff",
  headingColor: "#1a1a1a",
  titleColor: "#1a1a1a",
  priceColor: "#1a1a1a",
  buttonBgColor: "#1a1a1a",
  buttonTextColor: "#ffffff",
  borderRadius: 8,
  cardGap: 24,
  sectionPadding: 32,
  headingSize: 28,
  titleSize: 16,
  textAlign: "left",
  fontFamily: "theme",
  perRowDesktop: 4,
  perRowTablet: 2,
  perRowMobile: 2,
};

/** Products-per-row between tablet and desktop (990–1199px). */
export function perRowLaptop(c: Pick<SliderConfig, "perRowDesktop" | "perRowTablet">) {
  return Math.min(Math.max(c.perRowTablet, 3), c.perRowDesktop);
}

export const FONT_STACKS: Record<FontFamily, string> = {
  theme: "",
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', Times, serif",
};

// ---------- validation ----------

const clamp = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const text = (v: unknown, max: number, fallback: string) =>
  typeof v === "string" ? v.trim().slice(0, max) : fallback;
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;
const color = (v: unknown, fallback: string) =>
  typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim().toLowerCase() : fallback;

/**
 * Turns any input (form data, old saved data, a hacked request…) into a
 * valid SliderConfig. Unknown keys are dropped, bad values fall back to defaults.
 */
export function sanitizeConfig(input: unknown): SliderConfig {
  const i = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const d = DEFAULT_CONFIG;
  const perRowDesktop = clamp(i.perRowDesktop, 1, 6, d.perRowDesktop);
  return {
    heading: text(i.heading, 120, d.heading),
    subheading: text(i.subheading, 240, d.subheading),
    productsToShow: clamp(i.productsToShow, 1, MAX_PRODUCTS, d.productsToShow),
    sliderLayout: oneOf(i.sliderLayout, ["multiple", "single"] as const, d.sliderLayout),
    cardStyle: oneOf(i.cardStyle, ["classic", "horizontal", "overlay"] as const, d.cardStyle),
    cardLayout: oneOf(i.cardLayout, ["plain", "bordered", "elevated"] as const, d.cardLayout),
    showImage: bool(i.showImage, d.showImage),
    showTitle: bool(i.showTitle, d.showTitle),
    showPrice: bool(i.showPrice, d.showPrice),
    showVendor: bool(i.showVendor, d.showVendor),
    showAddToCart: bool(i.showAddToCart, d.showAddToCart),
    showBadges: bool(i.showBadges, d.showBadges),
    showStock: bool(i.showStock, d.showStock),
    buttonText: text(i.buttonText, 40, d.buttonText) || d.buttonText,
    buttonStyle: oneOf(i.buttonStyle, ["filled", "outline"] as const, d.buttonStyle),
    imageRatio: oneOf(i.imageRatio, ["square", "portrait", "landscape", "natural"] as const, d.imageRatio),
    imageFit: oneOf(i.imageFit, ["contain", "cover"] as const, d.imageFit),
    autoplay: bool(i.autoplay, d.autoplay),
    autoplaySpeed: clamp(i.autoplaySpeed, 2, 15, d.autoplaySpeed),
    loop: bool(i.loop, d.loop),
    showArrows: bool(i.showArrows, d.showArrows),
    arrowStyle: oneOf(i.arrowStyle, ["header", "sides"] as const, d.arrowStyle),
    showDots: bool(i.showDots, d.showDots),
    paginationStyle: oneOf(i.paginationStyle, ["dots", "bar"] as const, d.paginationStyle),
    swipe: bool(i.swipe, d.swipe),
    slidesToScroll: clamp(i.slidesToScroll, 0, 6, d.slidesToScroll),
    useThemeColors: bool(i.useThemeColors, d.useThemeColors),
    backgroundColor: color(i.backgroundColor, d.backgroundColor),
    cardBgColor: color(i.cardBgColor, d.cardBgColor),
    headingColor: color(i.headingColor, d.headingColor),
    titleColor: color(i.titleColor, d.titleColor),
    priceColor: color(i.priceColor, d.priceColor),
    buttonBgColor: color(i.buttonBgColor, d.buttonBgColor),
    buttonTextColor: color(i.buttonTextColor, d.buttonTextColor),
    borderRadius: clamp(i.borderRadius, 0, 32, d.borderRadius),
    cardGap: clamp(i.cardGap, 0, 48, d.cardGap),
    sectionPadding: clamp(i.sectionPadding, 0, 120, d.sectionPadding),
    headingSize: clamp(i.headingSize, 14, 56, d.headingSize),
    titleSize: clamp(i.titleSize, 11, 28, d.titleSize),
    textAlign: oneOf(i.textAlign, ["left", "center"] as const, d.textAlign),
    fontFamily: oneOf(i.fontFamily, ["theme", "sans", "serif"] as const, d.fontFamily),
    perRowDesktop,
    perRowTablet: Math.min(clamp(i.perRowTablet, 1, 4, d.perRowTablet), perRowDesktop),
    perRowMobile: clamp(i.perRowMobile, 1, 2, d.perRowMobile),
  };
}

/** Only real Shopify product GIDs, no duplicates, max MAX_PRODUCTS. */
export function sanitizeProductIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const ids = input.filter(
    (id): id is string => typeof id === "string" && /^gid:\/\/shopify\/Product\/\d+$/.test(id),
  );
  return [...new Set(ids)].slice(0, MAX_PRODUCTS);
}

/** Product data the dashboard list and the live preview need. */
export interface SliderProduct {
  id: string;
  title: string;
  handle: string;
  vendor: string;
  status: string; // ACTIVE | DRAFT | ARCHIVED | UNLISTED
  imageUrl: string | null;
  imageAlt: string;
  price: string; // decimal amount, e.g. "19.99"
  compareAtPrice: string | null;
  priceVaries: boolean;
  currencyCode: string;
  available: boolean;
  totalInventory: number | null;
}
