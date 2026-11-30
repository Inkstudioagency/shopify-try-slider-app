/**
 * Builds the Product Slider HTML for the dashboard's live preview.
 *
 * This mirrors extensions/product-slider/blocks/product_slider.liquid
 * (the "app dashboard" branch). The preview loads the extension's real CSS
 * and JS, so if the HTML matches, the preview looks and behaves like the
 * storefront. Keep the two files in sync when you change the markup.
 */
import type { SliderConfig, SliderProduct } from "./slider-config";
import { FONT_STACKS, perRowLaptop } from "./slider-config";

const esc = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const RATIOS: Record<SliderConfig["imageRatio"], string> = {
  square: "1 / 1",
  portrait: "3 / 4",
  landscape: "4 / 3",
  natural: "auto",
};

function money(amount: string, currencyCode: string) {
  const n = Number(amount);
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode || "USD" }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currencyCode}`;
  }
}

const ICON_PREV_20 =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_NEXT_20 =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_PREV_18 = ICON_PREV_20.replace(/width="20" height="20"/, 'width="18" height="18"');
const ICON_NEXT_18 = ICON_NEXT_20.replace(/width="20" height="20"/, 'width="18" height="18"');
const PLACEHOLDER_IMG =
  '<svg class="ps__img ps__img--placeholder" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="30" y="30" width="40" height="40" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="42" cy="44" r="4"/><path d="M33 66l12-12 8 8 6-6 8 10z"/></svg>';

/** Products per row actually used (the "Single slide" layout forces 1 everywhere). */
export function effectivePerRow(c: SliderConfig) {
  if (c.sliderLayout === "single") return { desktop: 1, laptop: 1, tablet: 1, mobile: 1 };
  return { desktop: c.perRowDesktop, laptop: perRowLaptop(c), tablet: c.perRowTablet, mobile: c.perRowMobile };
}

export function renderSliderHtml(c: SliderConfig, products: SliderProduct[]): string {
  const ratio = RATIOS[c.imageRatio];
  const perRow = effectivePerRow(c);

  const classes = ["ps"];
  if (ratio === "auto") classes.push("ps--natural");
  if (c.imageFit === "cover") classes.push("ps--fit-cover");
  if (c.cardLayout !== "plain") classes.push(`ps--card-${c.cardLayout}`);
  if (c.textAlign === "center") classes.push("ps--center");
  if (!c.swipe) classes.push("ps--no-swipe");
  if (!c.showImage) classes.push("ps--no-image");
  classes.push(`ps--style-${c.cardStyle}`);
  if (c.sliderLayout === "single") classes.push("ps--single");
  if (perRow.mobile === 1) classes.push("ps--mobile-1");
  if (c.buttonStyle === "filled") classes.push("ps--btn-filled");
  if (!c.useThemeColors) classes.push("ps--has-card-bg");

  const arrowsInHeader = c.showArrows && c.arrowStyle === "header";
  const arrowsOnSides = c.showArrows && c.arrowStyle === "sides";

  const vars: string[] = [
    `--ps-per-row-desktop: ${perRow.desktop}`,
    `--ps-per-row-laptop: ${perRow.laptop}`,
    `--ps-per-row-tablet: ${perRow.tablet}`,
    `--ps-per-row-mobile: ${perRow.mobile}`,
    `--ps-ratio: ${ratio}`,
    `--ps-radius: ${c.borderRadius}px`,
    `--ps-gap-custom: ${c.cardGap}px`,
    `--ps-pad-y: ${c.sectionPadding}px`,
    `--ps-heading-size: ${c.headingSize}px`,
    `--ps-title-size: ${c.titleSize}px`,
  ];
  if (FONT_STACKS[c.fontFamily]) vars.push(`--ps-font: ${FONT_STACKS[c.fontFamily]}`);
  if (!c.useThemeColors) {
    vars.push(
      `--ps-bg: ${c.backgroundColor}`,
      `--ps-card-bg: ${c.cardBgColor}`,
      `--ps-heading-color: ${c.headingColor}`,
      `--ps-title-color: ${c.titleColor}`,
      `--ps-price-color: ${c.priceColor}`,
      `--ps-btn-bg: ${c.buttonBgColor}`,
      `--ps-btn-text: ${c.buttonTextColor}`,
    );
  }

  let header = "";
  if (c.heading || c.subheading || arrowsInHeader) {
    header =
      '<div class="ps__header"><div class="ps__titles">' +
      (c.heading ? `<h2 class="ps__heading">${esc(c.heading)}</h2>` : "") +
      (c.subheading ? `<p class="ps__subheading">${esc(c.subheading)}</p>` : "") +
      "</div>" +
      (arrowsInHeader
        ? '<div class="ps__arrows">' +
          `<button type="button" class="ps__arrow" data-ps-prev aria-label="Previous products">${ICON_PREV_20}</button>` +
          `<button type="button" class="ps__arrow" data-ps-next aria-label="Next products">${ICON_NEXT_20}</button>` +
          "</div>"
        : "") +
      "</div>";
  }

  const shown = products.slice(0, c.productsToShow);
  const slides = shown.length
    ? shown.map((p) => renderSlide(c, p)).join("")
    : // Same as the Theme Editor placeholders (shown when nothing is selected)
      [1, 2, 3, 4].map((i) => renderPlaceholder(c, i)).join("");

  const pagination = c.showDots
    ? c.paginationStyle === "bar"
      ? '<div class="ps__progress" data-ps-progress hidden><span></span></div>'
      : '<div class="ps__dots" data-ps-dots hidden></div>'
    : "";

  return (
    `<product-slider class="${classes.join(" ")}" data-autoplay="${c.autoplay}" ` +
    `data-autoplay-delay="${c.autoplaySpeed * 1000}" data-loop="${c.loop}" data-scroll-by="${c.slidesToScroll}" ` +
    `style="${esc(vars.join("; "))}">` +
    header +
    '<div class="ps__viewport">' +
    (arrowsOnSides
      ? `<button type="button" class="ps__arrow ps__arrow--side ps__arrow--prev" data-ps-prev aria-label="Previous products">${ICON_PREV_18}</button>`
      : "") +
    `<ul class="ps__track" data-ps-track role="list" tabindex="0" aria-label="${esc(c.heading || "Products")}">` +
    slides +
    "</ul>" +
    (arrowsOnSides
      ? `<button type="button" class="ps__arrow ps__arrow--side ps__arrow--next" data-ps-next aria-label="Next products">${ICON_NEXT_18}</button>`
      : "") +
    "</div>" +
    pagination +
    "</product-slider>"
  );
}

function renderBadge(c: SliderConfig, p: SliderProduct) {
  if (!c.showBadges) return "";
  if (!p.available) return '<span class="ps__badges"><span class="ps__badge ps__badge--soldout">Sold out</span></span>';
  if (p.compareAtPrice !== null && Number(p.compareAtPrice) > Number(p.price)) {
    // Same integer math as the Liquid: (compare - price) * 100 / compare, rounded down
    const discount = Math.floor(((Number(p.compareAtPrice) - Number(p.price)) * 100) / Number(p.compareAtPrice));
    return `<span class="ps__badges"><span class="ps__badge">-${discount}%</span></span>`;
  }
  return "";
}

function renderSlide(c: SliderConfig, p: SliderProduct) {
  const media = c.showImage
    ? '<a href="#" class="ps__image-link" tabindex="-1" aria-hidden="true"><div class="ps__media">' +
      renderBadge(c, p) +
      (p.imageUrl
        ? `<img class="ps__img" src="${esc(withWidth(p.imageUrl, 800))}" alt="${esc(p.imageAlt)}" loading="lazy">`
        : PLACEHOLDER_IMG) +
      "</div></a>"
    : "";

  const onSale = p.compareAtPrice !== null && Number(p.compareAtPrice) > Number(p.price);
  const price = c.showPrice
    ? '<div class="ps__price">' +
      (onSale
        ? `<span class="ps__price-sale">${esc(money(p.price, p.currencyCode))}</span>` +
          `<s class="ps__price-compare">${esc(money(p.compareAtPrice!, p.currencyCode))}</s>`
        : `<span>${p.priceVaries ? "From " : ""}${esc(money(p.price, p.currencyCode))}</span>`) +
      "</div>"
    : "";

  const stock = c.showStock
    ? p.available
      ? '<span class="ps__stock">In stock</span>'
      : '<span class="ps__stock ps__stock--out">Out of stock</span>'
    : "";

  const atc = c.showAddToCart
    ? '<form class="ps__form" onsubmit="return false">' +
      `<button type="submit" class="ps__atc"${p.available ? "" : " disabled"}>${p.available ? esc(c.buttonText) : "Sold out"}</button>` +
      "</form>"
    : "";

  return (
    '<li class="ps__slide"><div class="ps__card">' +
    media +
    '<div class="ps__info">' +
    (c.showVendor && p.vendor ? `<p class="ps__vendor">${esc(p.vendor)}</p>` : "") +
    (c.showTitle ? `<a href="#" class="ps__title">${esc(p.title)}</a>` : "") +
    stock +
    price +
    atc +
    "</div></div></li>"
  );
}

function renderPlaceholder(c: SliderConfig, i: number) {
  return (
    '<li class="ps__slide"><div class="ps__card">' +
    (c.showImage ? `<div class="ps__media">${PLACEHOLDER_IMG}</div>` : "") +
    '<div class="ps__info">' +
    (c.showTitle ? `<span class="ps__title">Example product ${i}</span>` : "") +
    (c.showPrice ? '<div class="ps__price">$19.99</div>' : "") +
    (c.showAddToCart ? `<button type="button" class="ps__atc" disabled>${esc(c.buttonText)}</button>` : "") +
    "</div></div></li>"
  );
}

/** Shopify CDN image URLs accept a `width` parameter for a smaller file. */
function withWidth(url: string, width: number) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return url;
    u.searchParams.set("width", String(width));
    return u.toString();
  } catch {
    return url;
  }
}
