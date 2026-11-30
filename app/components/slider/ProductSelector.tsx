import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { MAX_PRODUCTS, type SliderProduct } from "../../lib/slider-config";
import styles from "./slider-dashboard.module.css";

type ProductsResponse =
  | {
      ok: true;
      products: SliderProduct[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    }
  | { ok: false; error: string };

export function formatMoney(amount: string, currencyCode: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode }).format(Number(amount));
  } catch {
    return `${amount} ${currencyCode}`;
  }
}

function StatusBadge({ status }: { status: string }) {
  if (status === "ACTIVE") return null;
  return (
    <s-badge tone={status === "DRAFT" ? "caution" : "neutral"}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </s-badge>
  );
}

function ProductThumb({ product }: { product: SliderProduct }) {
  return (
    <s-thumbnail
      src={product.imageUrl ? `${product.imageUrl}${product.imageUrl.includes("?") ? "&" : "?"}width=120` : undefined}
      alt={product.imageAlt}
      size="small"
    />
  );
}

/**
 * Selected products (reorder / remove) + a product browser that loads the
 * merchant's real products from Shopify (GET /app/products), with search
 * and "Load more" pagination.
 */
export function ProductSelector({
  selected,
  onChange,
}: {
  selected: SliderProduct[];
  onChange: (products: SliderProduct[]) => void;
}) {
  const [browsing, setBrowsing] = useState(selected.length === 0);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SliderProduct[]>([]);
  const [pageInfo, setPageInfo] = useState<{ hasNextPage: boolean; endCursor: string | null } | null>(null);
  const fetcher = useFetcher<ProductsResponse>();
  const appendNext = useRef(false);

  const selectedIds = new Set(selected.map((p) => p.id));
  const full = selected.length >= MAX_PRODUCTS;

  // Search (debounced): load the first page again whenever the text changes
  useEffect(() => {
    if (!browsing) return;
    const timer = setTimeout(() => {
      appendNext.current = false;
      fetcher.load(`/app/products?search=${encodeURIComponent(search)}`);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, browsing]);

  // New page arrived: replace (new search) or append (Load more)
  useEffect(() => {
    const data = fetcher.data;
    if (!data || !data.ok) return;
    setResults((prev) => (appendNext.current ? [...prev, ...data.products] : data.products));
    setPageInfo(data.pageInfo);
  }, [fetcher.data]);

  const loadMore = () => {
    if (!pageInfo?.endCursor) return;
    appendNext.current = true;
    fetcher.load(`/app/products?search=${encodeURIComponent(search)}&after=${encodeURIComponent(pageInfo.endCursor)}`);
  };

  const toggle = (product: SliderProduct) => {
    if (selectedIds.has(product.id)) onChange(selected.filter((p) => p.id !== product.id));
    else if (!full) onChange([...selected, product]);
  };

  const moveTo = (from: number, to: number) => {
    if (from === to || to < 0 || to >= selected.length) return;
    const next = [...selected];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  const move = (index: number, delta: number) => moveTo(index, index + delta);

  // Drag & drop reordering (the ↑ ↓ buttons do the same for keyboard users)
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const loading = fetcher.state === "loading";
  const error = fetcher.data && !fetcher.data.ok ? fetcher.data.error : null;

  return (
    <s-stack gap="base">
      {/* ---- Selected products ---- */}
      <div className={styles.rowBetween}>
        <s-text color="subdued">
          {selected.length} of {MAX_PRODUCTS} selected · drag to reorder
        </s-text>
        {selected.length > 0 && (
          <s-button variant="tertiary" tone="critical" onClick={() => onChange([])}>
            Clear all
          </s-button>
        )}
      </div>

      {selected.length === 0 ? (
        <div className={styles.emptyBox}>
          <s-text color="subdued">No products selected yet. Pick products below to fill your slider.</s-text>
        </div>
      ) : (
        <ul className={styles.productList}>
          {selected.map((p, i) => (
            <li
              key={p.id}
              className={`${styles.productRow} ${dragFrom === i ? styles.dragging : ""} ${
                dragOver === i && dragFrom !== null && dragFrom !== i ? styles.dropTarget : ""
              }`}
              draggable
              onDragStart={(e) => {
                setDragFrom(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOver !== i) setDragOver(i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null) moveTo(dragFrom, i);
                setDragFrom(null);
                setDragOver(null);
              }}
              onDragEnd={() => {
                setDragFrom(null);
                setDragOver(null);
              }}
            >
              <span className={styles.dragHandle} title="Drag to reorder" aria-hidden="true">
                <s-icon type="drag-handle" />
              </span>
              <span className={styles.position}>{i + 1}</span>
              <ProductThumb product={p} />
              <div className={styles.productText}>
                <span className={styles.productTitle}>{p.title}</span>
                <span className={styles.productMeta}>
                  {formatMoney(p.price, p.currencyCode)} <StatusBadge status={p.status} />
                </span>
              </div>
              <div className={styles.rowActions}>
                <s-button
                  variant="tertiary"
                  icon="arrow-up"
                  accessibilityLabel={`Move ${p.title} up`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                />
                <s-button
                  variant="tertiary"
                  icon="arrow-down"
                  accessibilityLabel={`Move ${p.title} down`}
                  disabled={i === selected.length - 1}
                  onClick={() => move(i, 1)}
                />
                <s-button
                  variant="tertiary"
                  tone="critical"
                  icon="delete"
                  accessibilityLabel={`Remove ${p.title}`}
                  onClick={() => toggle(p)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {selected.some((p) => p.status !== "ACTIVE") && (
        <s-banner tone="warning">
          Draft or archived products are saved, but only active products published to your Online Store appear on
          the storefront.
        </s-banner>
      )}

      {/* ---- Product browser ---- */}
      {!browsing ? (
        <s-button icon="plus" onClick={() => setBrowsing(true)}>
          Add products
        </s-button>
      ) : (
        <div className={styles.browser}>
          <div className={styles.rowBetween}>
            <s-text type="strong">Your products</s-text>
            <s-button variant="tertiary" onClick={() => setBrowsing(false)}>
              Done
            </s-button>
          </div>
          <s-search-field
            label="Search products"
            labelAccessibilityVisibility="exclusive"
            placeholder="Search by title, vendor, SKU…"
            value={search}
            onInput={(e) => setSearch(e.currentTarget.value)}
          />

          {error && <s-banner tone="critical">{error}</s-banner>}

          {!error && results.length === 0 && !loading && pageInfo && (
            <div className={styles.emptyBox}>
              <s-text color="subdued">
                {search ? `No products match “${search}”.` : "Your store has no active or draft products yet."}
              </s-text>
            </div>
          )}

          {results.length > 0 && (
            <ul className={styles.resultList}>
              {results.map((p) => {
                const checked = selectedIds.has(p.id);
                const disabled = !checked && full;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={`${styles.resultRow} ${checked ? styles.resultRowSelected : ""}`}
                      onClick={() => toggle(p)}
                      disabled={disabled}
                      aria-pressed={checked}
                    >
                      <span className={styles.checkMark} aria-hidden="true">
                        {checked ? "✓" : ""}
                      </span>
                      <ProductThumb product={p} />
                      <span className={styles.productText}>
                        <span className={styles.productTitle}>{p.title}</span>
                        <span className={styles.productMeta}>
                          {formatMoney(p.price, p.currencyCode)}
                          {p.totalInventory !== null && ` · ${p.totalInventory} in stock`}{" "}
                          <StatusBadge status={p.status} />
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {loading && (
            <div className={styles.center}>
              <s-spinner accessibilityLabel="Loading products" size="base" />
            </div>
          )}

          {!loading && pageInfo?.hasNextPage && (
            <s-button onClick={loadMore}>Load more products</s-button>
          )}
          {full && <s-text color="subdued">You reached the maximum of {MAX_PRODUCTS} products.</s-text>}
        </div>
      )}
    </s-stack>
  );
}
