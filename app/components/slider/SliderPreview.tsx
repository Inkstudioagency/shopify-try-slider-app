import { useEffect, useMemo, useRef, useState } from "react";
import type { SliderConfig, SliderProduct } from "../../lib/slider-config";
import { renderSliderHtml } from "../../lib/slider-render";

export type PreviewDevice = "desktop" | "tablet" | "mobile";

/** Simulated screen width for each preview mode (px). */
export const DEVICE_WIDTHS: Record<PreviewDevice, number> = {
  desktop: 1280,
  tablet: 820,
  mobile: 390,
};

/*
 * How it works:
 * - An <iframe> is a separate mini web page. It gets the storefront CSS + JS
 *   once, and its own width (1280 / 820 / 390px), so the slider's CSS media
 *   queries react exactly like on a real desktop, tablet or phone.
 * - The iframe is scaled down with CSS `transform` to fit the panel.
 * - On every settings change we send the new HTML with postMessage; the
 *   iframe swaps it in. No reload, no saving needed.
 */
/** sliderCss / sliderJs = the REAL storefront files (sent by the server), so the
 *  preview looks and behaves exactly like the store. */
const frameDoc = (sliderCss: string, sliderJs: string) => `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin: 0; background: #fff; }
  body { font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1a1a1a; }
  #root { min-height: 40px; }
</style>
<style>${sliderCss}</style>
</head><body><div id="root"></div>
<script>${sliderJs.replace(/<\/script/gi, "<\\/script")}</script>
<script>
  var root = document.getElementById('root');
  var reportHeight = function () {
    parent.postMessage({ type: 'ps-height', height: Math.ceil(root.getBoundingClientRect().height) }, '*');
  };
  window.addEventListener('message', function (e) {
    if (!e.data) return;
    if (e.data.type === 'ps-render') { root.innerHTML = e.data.html; reportHeight(); }
    // The dashboard "knocks" until we answer, so it does not matter who loads first
    if (e.data.type === 'ps-ping') parent.postMessage({ type: 'ps-ready' }, '*');
  });
  // Report the content height (not the frame height, which never shrinks)
  new ResizeObserver(reportHeight).observe(root);
  parent.postMessage({ type: 'ps-ready' }, '*');
</script>
</body></html>`;

export function SliderPreview({
  config,
  products,
  device,
  assets,
}: {
  config: SliderConfig;
  products: SliderProduct[];
  device: PreviewDevice;
  assets: { css: string; js: string };
}) {
  const srcDoc = useMemo(() => frameDoc(assets.css, assets.js), [assets.css, assets.js]);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [contentHeight, setContentHeight] = useState(420);
  const [boxWidth, setBoxWidth] = useState(0);

  const html = useMemo(() => renderSliderHtml(config, products), [config, products]);
  const deviceWidth = DEVICE_WIDTHS[device];
  const scale = boxWidth ? Math.min(1, boxWidth / deviceWidth) : 1;

  // Messages from the iframe (ready + its content height)
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === "ps-ready") setReady(true);
      if (e.data?.type === "ps-height" && typeof e.data.height === "number") setContentHeight(e.data.height);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // The iframe may have loaded (and said "ready") before React started
  // listening — e.g. when the page is rendered on the server. Keep asking
  // until it answers.
  useEffect(() => {
    if (ready) return;
    const ping = () => frameRef.current?.contentWindow?.postMessage({ type: "ps-ping" }, "*");
    ping();
    const timer = setInterval(ping, 250);
    return () => clearInterval(timer);
  }, [ready, srcDoc]);

  // Send the new slider HTML whenever settings or products change
  useEffect(() => {
    if (ready) frameRef.current?.contentWindow?.postMessage({ type: "ps-render", html }, "*");
  }, [ready, html, device]);

  // Track the available panel width to scale the "screen"
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={boxRef} style={{ width: "100%" }}>
      <div
        style={{
          width: deviceWidth * scale,
          height: contentHeight * scale,
          margin: "0 auto",
          overflow: "hidden",
          borderRadius: device === "desktop" ? 8 : 16,
          boxShadow: "0 0 0 1px rgba(0,0,0,.08), 0 6px 20px rgba(0,0,0,.06)",
          background: "#fff",
          transition: "width .2s ease",
        }}
      >
        <iframe
          ref={frameRef}
          title="Product slider live preview"
          srcDoc={srcDoc}
          // allow-scripts only: the preview cannot submit forms or open pages
          sandbox="allow-scripts"
          style={{
            width: deviceWidth,
            height: contentHeight,
            border: 0,
            display: "block",
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
          }}
        />
      </div>
    </div>
  );
}
