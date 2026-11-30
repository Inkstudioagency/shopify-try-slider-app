import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { searchProducts } from "../models/slider.server";

/**
 * GET /app/products?search=shirt&after=<cursor>
 * Returns one page (20) of the current merchant's products as JSON.
 * Used by the product picker in the Product Slider dashboard.
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const url = new URL(request.url);

  try {
    const result = await searchProducts(admin, {
      search: url.searchParams.get("search") ?? "",
      after: url.searchParams.get("after"),
    });
    return Response.json({ ok: true as const, ...result });
  } catch (error) {
    console.error("Product search failed", error);
    return Response.json(
      { ok: false as const, error: "Could not load products from Shopify. Please try again." },
      { status: 500 },
    );
  }
};
