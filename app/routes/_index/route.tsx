import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";

import styles from "./styles.module.css";

// Public landing page (shown only if someone opens the app URL directly).
// App Store requirement 2.3.1: never ask merchants to type their
// myshopify.com domain, so there is no login form here. Installation
// always starts from the Shopify App Store / Shopify admin.
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  return null;
};

export default function App() {
  return (
    <div className={styles.index}>
      <div className={styles.content}>
        <h1 className={styles.heading}>Product Slider</h1>
        <p className={styles.text}>
          A responsive product carousel for your Shopify store, added from the
          theme editor without touching code.
        </p>
        <ul className={styles.list}>
          <li>
            <strong>Pick your products</strong>. Choose up to 12 products to
            feature anywhere on your store.
          </li>
          <li>
            <strong>Looks right on every screen</strong>. Swipe on mobile,
            arrows and autoplay on desktop.
          </li>
          <li>
            <strong>Matches your theme</strong>. Uses your theme&apos;s fonts
            and colors. Your theme code is never changed.
          </li>
        </ul>
        <p className={styles.text}>
          Install Product Slider from the Shopify App Store.
        </p>
      </div>
    </div>
  );
}
