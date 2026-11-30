import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

// File name of the app block (extensions/product-slider/blocks/product_slider.liquid)
const BLOCK_HANDLE = "product_slider";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  // Deep link that opens the Theme Editor with the Product Slider block
  // already added to the home page (App Store requirement 5.1.3).
  const apiKey = process.env.SHOPIFY_API_KEY || "";
  const params = new URLSearchParams({
    template: "index",
    addAppBlockId: `${apiKey}/${BLOCK_HANDLE}`,
    target: "newAppsSection",
  });
  const addBlockUrl = `https://${session.shop}/admin/themes/current/editor?${params.toString()}`;

  return { addBlockUrl };
};

export default function Index() {
  const { addBlockUrl } = useLoaderData<typeof loader>();

  return (
    <s-page heading="Product Slider">
      <s-section heading="Add the Product Slider to your store">
        <s-paragraph>
          Show a swipeable carousel of products you choose, with prices and
          Add to cart buttons. It works on desktop, tablet and mobile, and
          uses your theme&apos;s fonts and colors. No code editing needed.
        </s-paragraph>
        <s-button variant="primary" href={addBlockUrl} target="_blank">
          Add slider to home page
        </s-button>
      </s-section>

      <s-section heading="Setup steps">
        <s-ordered-list>
          <s-list-item>
            Open <s-link href="/app/slider">Product Slider</s-link> in the app
            menu. Pick products from your store and customize the design while
            watching the live preview.
          </s-list-item>
          <s-list-item>
            Click <s-text type="strong">Save changes</s-text>.
          </s-list-item>
          <s-list-item>
            Click <s-text type="strong">Add slider to home page</s-text>. The
            theme editor opens with the Product Slider already added and your
            saved design applied.
          </s-list-item>
          <s-list-item>
            Click <s-text type="strong">Save</s-text> in the theme editor.
            Later design changes only need to be saved in the app.
          </s-list-item>
        </s-ordered-list>
        <s-paragraph>
          To add it to another page: open{" "}
          <s-text type="strong">Online Store → Themes → Customize</s-text>, go
          to the page, click <s-text type="strong">Add section</s-text> (or{" "}
          <s-text type="strong">Add block</s-text>), open the{" "}
          <s-text type="strong">Apps</s-text> tab and choose{" "}
          <s-text type="strong">Product Slider</s-text>.
        </s-paragraph>
      </s-section>

      <s-section slot="aside" heading="Requirements">
        <s-paragraph>
          Works with Online Store 2.0 themes (for example Dawn and Horizon).
          Older “vintage” themes don&apos;t support app blocks.
        </s-paragraph>
      </s-section>

      <s-section slot="aside" heading="Remove the slider">
        <s-paragraph>
          In the theme editor, select the Product Slider block and click{" "}
          <s-text type="strong">Remove block</s-text>. Uninstalling the app
          also removes it from your storefront. Your theme code is never
          changed.
        </s-paragraph>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
