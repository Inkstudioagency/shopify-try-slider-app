/**
 * The storefront slider's real CSS and JS, read on the SERVER and sent to the
 * dashboard with the loader data (used by the live preview).
 *
 * Why not import them in the browser? In development the Shopify CLI proxy
 * reserves every URL that starts with /extensions/ for its own extension
 * server, so a browser request for /extensions/product-slider/... returns 404
 * and the dashboard page failed to load. Reading the files here avoids that.
 */
import sliderCss from "../../extensions/product-slider/assets/product-slider.css?raw";
import sliderJs from "../../extensions/product-slider/assets/product-slider.js?raw";

export function getSliderAssets() {
  return { css: sliderCss, js: sliderJs };
}
