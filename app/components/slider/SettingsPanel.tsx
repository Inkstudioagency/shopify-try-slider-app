import { useState, type ReactNode } from "react";
import type {
  ArrowStyle,
  ButtonStyle,
  CardLayout,
  CardStyle,
  PaginationStyle,
  SliderConfig,
  SliderLayout,
} from "../../lib/slider-config";
import { MAX_PRODUCTS } from "../../lib/slider-config";
import type { PreviewDevice } from "./SliderPreview";
import styles from "./slider-dashboard.module.css";

type Update = <K extends keyof SliderConfig>(key: K, value: SliderConfig[K]) => void;

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** Collapsible settings card (native <details>, keyboard accessible). */
export function Group({
  title,
  description,
  icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  description?: string;
  icon: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className={styles.group} open={defaultOpen}>
      <summary className={styles.groupSummary}>
        <span className={styles.groupIcon} aria-hidden="true">
          <s-icon type={icon as "settings"} />
        </span>
        <span className={styles.groupText}>
          <span className={styles.groupTitle}>{title}</span>
          {description && <span className={styles.groupDescription}>{description}</span>}
        </span>
        <span className={styles.groupChevron} aria-hidden="true">
          <s-icon type="chevron-down" />
        </span>
      </summary>
      <div className={styles.groupBody}>{children}</div>
    </details>
  );
}

/** A setting row: title + helper text on the left, on/off switch on the right. */
function ToggleRow({
  title,
  description,
  checked,
  onChange,
  children,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children?: ReactNode; // extra controls shown while the switch is on
}) {
  return (
    <div className={`${styles.settingRow} ${checked ? styles.settingRowOn : ""}`}>
      <div className={styles.settingRowMain}>
        <div className={styles.settingRowText}>
          <span className={styles.settingTitle}>{title}</span>
          {description && <span className={styles.settingDescription}>{description}</span>}
        </div>
        <s-switch
          label={title}
          labelAccessibilityVisibility="exclusive"
          checked={checked}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
      </div>
      {checked && children && <div className={styles.settingRowExtra}>{children}</div>}
    </div>
  );
}

/** Picture tiles to choose one option (layouts, templates, styles). */
function Tiles<T extends string>({
  label,
  value,
  options,
  columns = 3,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string; art: ReactNode }[];
  columns?: number;
  onChange: (v: T) => void;
}) {
  const id = `tiles-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div>
      <span className={styles.fieldLabel} id={id}>
        {label}
      </span>
      <div
        className={styles.tiles}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        role="radiogroup"
        aria-labelledby={id}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={`${styles.tile} ${value === o.value ? styles.tileActive : ""}`}
            onClick={() => onChange(o.value)}
          >
            <span className={styles.tileArt} aria-hidden="true">
              {o.art}
            </span>
            <span className={styles.tileName}>{o.label}</span>
            {o.hint && <span className={styles.tileHint}>{o.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Slider + number box, like "Seconds to display each slide". */
function RangeInput({
  label,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  const clampValue = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  const id = `range-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className={styles.range}>
      <label className={styles.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <div className={styles.rangeRow}>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange(clampValue(Number(e.currentTarget.value)))}
          className={styles.rangeSlider}
          style={{ ["--fill" as string]: `${((value - min) / (max - min)) * 100}%` }}
        />
        <div className={styles.rangeBox}>
          <input
            type="number"
            min={min}
            max={max}
            value={value}
            aria-label={label}
            onChange={(e) => {
              if (e.currentTarget.value !== "") onChange(clampValue(Number(e.currentTarget.value)));
            }}
          />
          {suffix && <span>{suffix}</span>}
        </div>
      </div>
    </div>
  );
}

function Choice<T extends string>({
  label,
  details,
  value,
  options,
  onChange,
}: {
  label: string;
  details?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <s-select label={label} details={details} value={value} onChange={(e) => onChange(e.currentTarget.value as T)}>
      {options.map((o) => (
        <s-option key={o.value} value={o.value}>
          {o.label}
        </s-option>
      ))}
    </s-select>
  );
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <s-color-field
      label={label}
      value={value}
      onChange={(e) => {
        const v = e.currentTarget.value;
        if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(v.toLowerCase());
      }}
    />
  );
}

// ---------- small drawings for the tiles (pure CSS boxes) ----------
const Art = ({ kind }: { kind: string }) => <span className={`${styles.art} ${styles[`art_${kind}`]}`}><i /><i /><i /></span>;

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

type Tab = "content" | "behavior" | "design";
const TABS: { id: Tab; label: string; icon: string; hint: string }[] = [
  { id: "content", label: "Content", icon: "product", hint: "Choose the content" },
  { id: "behavior", label: "Behavior", icon: "settings", hint: "Set how it behaves" },
  { id: "design", label: "Design", icon: "color", hint: "Edit the look" },
];

export function SettingsTabs({
  config,
  update,
  onDeviceFocus,
  productsPanel,
  productCount,
}: {
  config: SliderConfig;
  update: Update;
  onDeviceFocus: (device: PreviewDevice) => void;
  productsPanel: ReactNode;
  productCount: number;
}) {
  const [tab, setTab] = useState<Tab>("content");
  const c = config;

  return (
    <div className={styles.tabsWrap}>
      <div className={styles.tabBar} role="tablist" aria-label="Slider settings">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            className={`${styles.tab} ${tab === t.id ? styles.tabActive : ""}`}
            onClick={() => setTab(t.id)}
          >
            <s-icon type={t.icon as "settings"} />
            <span>
              <span className={styles.tabLabel}>{t.label}</span>
              <span className={styles.tabHint}>{t.hint}</span>
            </span>
          </button>
        ))}
      </div>

      {/* ------------------------------ CONTENT ------------------------------ */}
      <div role="tabpanel" id="panel-content" aria-labelledby="tab-content" hidden={tab !== "content"} className={styles.tabPanel}>
        <Group title="Products" description={`${productCount} selected from your store`} icon="product">
          {productsPanel}
        </Group>

        <Group title="Heading" description="Title and short text above the slider" icon="text">
          <s-text-field
            label="Heading"
            value={c.heading}
            maxLength={120}
            placeholder="Leave empty to hide"
            onInput={(e) => update("heading", e.currentTarget.value)}
          />
          <s-text-area
            label="Subheading"
            value={c.subheading}
            maxLength={240}
            rows={2}
            placeholder="Optional short line under the heading"
            onInput={(e) => update("subheading", e.currentTarget.value)}
          />
        </Group>

        <Group title="Product card" description="What each product card shows" icon="image">
          <RangeInput
            label="Products to display"
            value={c.productsToShow}
            min={1}
            max={MAX_PRODUCTS}
            onChange={(v) => update("productsToShow", v)}
          />
          <ToggleRow title="Product image" checked={c.showImage} onChange={(v) => update("showImage", v)} />
          <ToggleRow title="Product title" checked={c.showTitle} onChange={(v) => update("showTitle", v)} />
          <ToggleRow title="Vendor" description="Brand name above the title" checked={c.showVendor} onChange={(v) => update("showVendor", v)} />
          <ToggleRow title="Price" description="Shows the compare-at price when on sale" checked={c.showPrice} onChange={(v) => update("showPrice", v)} />
          <ToggleRow
            title="Sale & sold-out badges"
            description="“-20%” or “Sold out” label on the image"
            checked={c.showBadges}
            onChange={(v) => update("showBadges", v)}
          />
          <ToggleRow
            title="Stock status"
            description="Green “In stock” or red “Out of stock” label"
            checked={c.showStock}
            onChange={(v) => update("showStock", v)}
          />
          <ToggleRow
            title="Add to cart button"
            description="Adds the first available variant to the cart"
            checked={c.showAddToCart}
            onChange={(v) => update("showAddToCart", v)}
          >
            <s-text-field
              label="Button text"
              value={c.buttonText}
              maxLength={40}
              placeholder="Add to cart"
              onInput={(e) => update("buttonText", e.currentTarget.value)}
            />
          </ToggleRow>
        </Group>
      </div>

      {/* ------------------------------ BEHAVIOR ------------------------------ */}
      <div role="tabpanel" id="panel-behavior" aria-labelledby="tab-behavior" hidden={tab !== "behavior"} className={styles.tabPanel}>
        <Group title="Movement" description="How the slider moves" icon="settings">
          <ToggleRow
            title="Enable auto-slide"
            description="Automatically moves to the next products. Pauses while the shopper hovers or touches it."
            checked={c.autoplay}
            onChange={(v) => update("autoplay", v)}
          >
            <RangeInput
              label="Seconds to display each slide"
              value={c.autoplaySpeed}
              min={2}
              max={15}
              suffix="sec"
              onChange={(v) => update("autoplaySpeed", v)}
            />
          </ToggleRow>
          <ToggleRow
            title="Enable infinite loop"
            description="After the last product, the arrows jump back to the first one"
            checked={c.loop}
            onChange={(v) => update("loop", v)}
          />
          <ToggleRow
            title="Touch swipe"
            description="Let shoppers swipe or scroll the row with a finger or trackpad"
            checked={c.swipe}
            onChange={(v) => update("swipe", v)}
          />
          <Choice
            label="Slides to scroll"
            details="How far one arrow click, dot or auto-slide step moves"
            value={String(c.slidesToScroll)}
            options={[
              { value: "1", label: "1 product" },
              { value: "2", label: "2 products" },
              { value: "3", label: "3 products" },
              { value: "0", label: "One full page" },
            ]}
            onChange={(v) => update("slidesToScroll", Number(v))}
          />
        </Group>

        <Group title="Navigation" description="Arrows and pagination" icon="arrow-right">
          <ToggleRow title="Navigation arrows" checked={c.showArrows} onChange={(v) => update("showArrows", v)}>
            <Tiles<ArrowStyle>
              label="Arrow position"
              value={c.arrowStyle}
              columns={2}
              options={[
                { value: "header", label: "Next to heading", art: <Art kind="arrowsHeader" /> },
                { value: "sides", label: "On the sides", art: <Art kind="arrowsSides" /> },
              ]}
              onChange={(v) => update("arrowStyle", v)}
            />
          </ToggleRow>
          <ToggleRow
            title="Pagination"
            description="Shows where the shopper is in the slider"
            checked={c.showDots}
            onChange={(v) => update("showDots", v)}
          >
            <Tiles<PaginationStyle>
              label="Pagination style"
              value={c.paginationStyle}
              columns={2}
              options={[
                { value: "dots", label: "Dots", art: <Art kind="dots" /> },
                { value: "bar", label: "Progress bar", art: <Art kind="bar" /> },
              ]}
              onChange={(v) => update("paginationStyle", v)}
            />
          </ToggleRow>
        </Group>
      </div>

      {/* ------------------------------ DESIGN ------------------------------ */}
      <div role="tabpanel" id="panel-design" aria-labelledby="tab-design" hidden={tab !== "design"} className={styles.tabPanel}>
        <Group title="Layout" description="Slider layout and card template" icon="layout-block">
          <Tiles<SliderLayout>
            label="Slider layout"
            value={c.sliderLayout}
            columns={2}
            options={[
              { value: "multiple", label: "Multiple products", hint: "Several cards per view", art: <Art kind="multiple" /> },
              { value: "single", label: "Single slide", hint: "One large product", art: <Art kind="single" /> },
            ]}
            onChange={(v) => update("sliderLayout", v)}
          />
          <Tiles<CardStyle>
            label="Card template"
            value={c.cardStyle}
            options={[
              { value: "classic", label: "Classic", hint: "Image on top", art: <Art kind="classic" /> },
              { value: "horizontal", label: "Horizontal", hint: "Image left", art: <Art kind="horizontal" /> },
              { value: "overlay", label: "Overlay", hint: "Text on image", art: <Art kind="overlay" /> },
            ]}
            onChange={(v) => update("cardStyle", v)}
          />
          <Tiles<CardLayout>
            label="Card frame"
            value={c.cardLayout}
            options={[
              { value: "plain", label: "None", art: <Art kind="framePlain" /> },
              { value: "bordered", label: "Outline", art: <Art kind="frameBorder" /> },
              { value: "elevated", label: "Shadow", art: <Art kind="frameShadow" /> },
            ]}
            onChange={(v) => update("cardLayout", v)}
          />
          <div className={styles.twoCols}>
            <Choice
              label="Image shape"
              value={c.imageRatio}
              options={[
                { value: "square", label: "Square (1:1)" },
                { value: "portrait", label: "Portrait (3:4)" },
                { value: "landscape", label: "Landscape (4:3)" },
                { value: "natural", label: "Original" },
              ]}
              onChange={(v) => update("imageRatio", v)}
            />
            <Choice
              label="Image fit"
              value={c.imageFit}
              options={[
                { value: "contain", label: "Show whole image" },
                { value: "cover", label: "Fill & crop" },
              ]}
              onChange={(v) => update("imageFit", v)}
            />
          </div>
        </Group>

        <Group title="Products per row" description="How many cards each device shows" icon="desktop">
          {c.sliderLayout === "single" ? (
            <s-banner tone="info">“Single slide” shows one product at a time on every device.</s-banner>
          ) : (
            <>
              <RangeInput
                label="Desktop (990px and wider)"
                value={c.perRowDesktop}
                min={1}
                max={6}
                onChange={(v) => {
                  update("perRowDesktop", v);
                  if (c.perRowTablet > v) update("perRowTablet", v);
                  onDeviceFocus("desktop");
                }}
              />
              <RangeInput
                label="Tablet (768–989px)"
                value={c.perRowTablet}
                min={1}
                max={Math.min(4, c.perRowDesktop)}
                onChange={(v) => {
                  update("perRowTablet", v);
                  onDeviceFocus("tablet");
                }}
              />
              <RangeInput
                label="Mobile (below 768px)"
                value={c.perRowMobile}
                min={1}
                max={2}
                onChange={(v) => {
                  update("perRowMobile", v);
                  onDeviceFocus("mobile");
                }}
              />
            </>
          )}
        </Group>

        <Group title="Colors" description="Background, card, text and button colors" icon="color">
          <ToggleRow
            title="Use custom colors"
            description="Off = the slider uses your theme's colors"
            checked={!c.useThemeColors}
            onChange={(v) => update("useThemeColors", !v)}
          >
            <div className={styles.twoCols}>
              <ColorInput label="Section background" value={c.backgroundColor} onChange={(v) => update("backgroundColor", v)} />
              <ColorInput label="Card background" value={c.cardBgColor} onChange={(v) => update("cardBgColor", v)} />
              <ColorInput label="Heading" value={c.headingColor} onChange={(v) => update("headingColor", v)} />
              <ColorInput label="Product title" value={c.titleColor} onChange={(v) => update("titleColor", v)} />
              <ColorInput label="Price" value={c.priceColor} onChange={(v) => update("priceColor", v)} />
              <ColorInput label="Button" value={c.buttonBgColor} onChange={(v) => update("buttonBgColor", v)} />
              <ColorInput label="Button text" value={c.buttonTextColor} onChange={(v) => update("buttonTextColor", v)} />
            </div>
          </ToggleRow>
          <Tiles<ButtonStyle>
            label="Button style"
            value={c.buttonStyle}
            columns={2}
            options={[
              { value: "filled", label: "Filled", art: <Art kind="btnFilled" /> },
              { value: "outline", label: "Outline", art: <Art kind="btnOutline" /> },
            ]}
            onChange={(v) => update("buttonStyle", v)}
          />
        </Group>

        <Group title="Spacing & corners" icon="layout-section" defaultOpen={false}>
          <RangeInput label="Corner radius" value={c.borderRadius} min={0} max={32} suffix="px" onChange={(v) => update("borderRadius", v)} />
          <RangeInput label="Space between cards" value={c.cardGap} min={0} max={48} suffix="px" onChange={(v) => update("cardGap", v)} />
          <RangeInput
            label="Section padding (top & bottom)"
            value={c.sectionPadding}
            min={0}
            max={120}
            suffix="px"
            onChange={(v) => update("sectionPadding", v)}
          />
        </Group>

        <Group title="Typography" icon="text" defaultOpen={false}>
          <div className={styles.twoCols}>
            <Choice
              label="Font"
              value={c.fontFamily}
              options={[
                { value: "theme", label: "Theme font" },
                { value: "sans", label: "Modern sans-serif" },
                { value: "serif", label: "Classic serif" },
              ]}
              onChange={(v) => update("fontFamily", v)}
            />
            <Choice
              label="Text alignment"
              value={c.textAlign}
              options={[
                { value: "left", label: "Left" },
                { value: "center", label: "Center" },
              ]}
              onChange={(v) => update("textAlign", v)}
            />
          </div>
          <RangeInput label="Heading size" value={c.headingSize} min={14} max={56} suffix="px" onChange={(v) => update("headingSize", v)} />
          <RangeInput label="Product title size" value={c.titleSize} min={11} max={28} suffix="px" onChange={(v) => update("titleSize", v)} />
        </Group>
      </div>
    </div>
  );
}
