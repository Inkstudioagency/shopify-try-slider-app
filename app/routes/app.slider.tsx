import { useCallback, useEffect, useMemo, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getProductsByIds, getSavedSlider, saveSlider } from "../models/slider.server";
import { getSliderAssets } from "../lib/slider-assets.server";
import type { SliderConfig, SliderProduct } from "../lib/slider-config";
import { ProductSelector } from "../components/slider/ProductSelector";
import { SettingsTabs } from "../components/slider/SettingsPanel";
import { SliderPreview, type PreviewDevice } from "../components/slider/SliderPreview";
import styles from "../components/slider/slider-dashboard.module.css";

const BLOCK_HANDLE = "product_slider";

// ---------- server: load ----------
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const saved = await getSavedSlider(session.shop);

  let products: SliderProduct[] = [];
  let productsError: string | null = null;
  try {
    products = await getProductsByIds(admin, saved.productIds);
  } catch (error) {
    console.error("Could not load selected products", error);
    productsError = "Your saved products could not be loaded from Shopify. Reload the page to try again.";
  }

  const params = new URLSearchParams({
    template: "index",
    addAppBlockId: `${process.env.SHOPIFY_API_KEY || ""}/${BLOCK_HANDLE}`,
    target: "newAppsSection",
  });

  return {
    config: saved.config,
    products,
    savedAt: saved.savedAt,
    productsError,
    missingProducts: saved.productIds.length - products.length,
    addBlockUrl: `https://${session.shop}/admin/themes/current/editor?${params.toString()}`,
    previewAssets: getSliderAssets(),
  };
};

// ---------- server: save ----------
export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  try {
    const result = await saveSlider(
      admin,
      session.shop,
      JSON.parse(String(form.get("config") ?? "{}")),
      JSON.parse(String(form.get("productIds") ?? "[]")),
    );
    return { ok: true as const, savedAt: result.savedAt };
  } catch (error) {
    console.error("Saving slider failed", error);
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Something went wrong while saving.",
    };
  }
};

// ---------- browser: the dashboard ----------
export default function SliderDashboard() {
  const loaded = useLoaderData<typeof loader>();
  const shopify = useAppBridge();
  const fetcher = useFetcher<typeof action>();

  const [config, setConfig] = useState<SliderConfig>(loaded.config);
  const [products, setProducts] = useState<SliderProduct[]>(loaded.products);
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({ config: loaded.config, ids: loaded.products.map((p) => p.id) }),
  );

  const current = useMemo(() => JSON.stringify({ config, ids: products.map((p) => p.id) }), [config, products]);
  const dirty = current !== savedSnapshot;
  const saving = fetcher.state !== "idle";
  const saveError = fetcher.data && !fetcher.data.ok ? fetcher.data.error : null;

  const update = useCallback(<K extends keyof SliderConfig>(key: K, value: SliderConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }, []);

  const save = () => {
    fetcher.submit(
      { config: JSON.stringify(config), productIds: JSON.stringify(products.map((p) => p.id)) },
      { method: "post" },
    );
  };

  const discard = () => {
    setConfig(loaded.config);
    setProducts(loaded.products);
  };

  // Result of a save
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok) {
      setSavedSnapshot(current);
      shopify.toast.show("Slider saved. Your storefront is updated.");
    } else {
      shopify.toast.show("Could not save changes", { isError: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  // Warn before leaving the page with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  return (
    <s-page heading="Product Slider" inlineSize="large">
      <s-button slot="primary-action" variant="primary" onClick={save} loading={saving} disabled={!dirty || saving}>
        Save changes
      </s-button>
      <s-button slot="secondary-actions" onClick={discard} disabled={!dirty || saving}>
        Discard
      </s-button>
      <s-button slot="secondary-actions" href={loaded.addBlockUrl} target="_blank">
        Add to theme
      </s-button>

      <s-stack gap="base">
        {saveError && (
          <s-banner tone="critical" heading="Your changes were not saved">
            {saveError}
          </s-banner>
        )}
        {loaded.productsError && <s-banner tone="warning">{loaded.productsError}</s-banner>}
        {loaded.missingProducts > 0 && !loaded.productsError && (
          <s-banner tone="info">
            {loaded.missingProducts} saved product{loaded.missingProducts > 1 ? "s were" : " was"} deleted from your
            store and removed from the list. Save to update your storefront.
          </s-banner>
        )}

        <div className={styles.layout}>
          {/* ---------- LEFT: settings ---------- */}
          <div className={styles.settingsColumn}>
            <SettingsTabs
              config={config}
              update={update}
              onDeviceFocus={setDevice}
              productCount={products.length}
              productsPanel={<ProductSelector selected={products} onChange={setProducts} />}
            />
          </div>

          {/* ---------- RIGHT: live preview ---------- */}
          <div className={styles.previewColumn}>
            <div className={styles.previewCard}>
              <div className={styles.previewToolbar}>
                <s-stack direction="inline" gap="small-200" alignItems="center">
                  <s-heading>Live preview</s-heading>
                  {dirty ? <s-badge tone="caution">Unsaved changes</s-badge> : <s-badge tone="success">Saved</s-badge>}
                </s-stack>
                <div className={styles.segmented} role="radiogroup" aria-label="Preview device">
                  {(["desktop", "tablet", "mobile"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      role="radio"
                      aria-checked={device === d}
                      className={`${styles.segment} ${device === d ? styles.segmentActive : ""}`}
                      onClick={() => setDevice(d)}
                    >
                      <s-icon type={d} />
                      <span>{d.charAt(0).toUpperCase() + d.slice(1)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.previewStage}>
                <SliderPreview config={config} products={products} device={device} assets={loaded.previewAssets} />
              </div>
              <div className={styles.previewNote}>
                <s-text color="subdued">
                  Changes show here instantly. Click <s-text type="strong">Save changes</s-text> to publish them to your
                  storefront. Fonts set to “Theme font” use your theme&apos;s font on the live store.
                </s-text>
              </div>
            </div>
          </div>
        </div>
      </s-stack>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
