/**
 * Server-side helpers for the Product Slider dashboard.
 *
 * - Database (Prisma `SliderConfig`): the dashboard's saved state, one row per shop.
 * - Shopify Admin GraphQL: fetch the merchant's products, and write the
 *   configuration to app-data metafields so the storefront block can read it:
 *     app.metafields.product_slider.config    -> json
 *     app.metafields.product_slider.products  -> list.product_reference
 *
 * Every function receives the `shop` / `admin` client of the CURRENT merchant
 * (from authenticate.admin), so one store can never read or write another
 * store's data.
 */
import db from "../db.server";
import {
  DEFAULT_CONFIG,
  sanitizeConfig,
  sanitizeProductIds,
  type SliderConfig,
  type SliderProduct,
} from "../lib/slider-config";

export const METAFIELD_NAMESPACE = "product_slider";

// The `admin` object returned by authenticate.admin(request)
type AdminClient = {
  graphql: (query: string, options?: { variables?: Record<string, unknown> }) => Promise<Response>;
};

// ---------------- database ----------------

export async function getSavedSlider(shop: string) {
  const row = await db.sliderConfig.findUnique({ where: { shop } });
  if (!row) {
    return { config: DEFAULT_CONFIG, productIds: [] as string[], savedAt: null as string | null };
  }
  return {
    config: sanitizeConfig(safeJson(row.settings)),
    productIds: sanitizeProductIds(safeJson(row.productIds)),
    savedAt: row.updatedAt.toISOString(),
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// ---------------- products (Admin GraphQL) ----------------

const PRODUCT_FIELDS = `#graphql
  fragment SliderProductFields on Product {
    id
    title
    handle
    vendor
    status
    totalInventory
    featuredMedia {
      preview {
        image {
          url
          altText
        }
      }
    }
    priceRangeV2 {
      minVariantPrice {
        amount
        currencyCode
      }
      maxVariantPrice {
        amount
      }
    }
    variants(first: 10) {
      nodes {
        availableForSale
        compareAtPrice
      }
    }
  }
`;

type ProductNode = {
  id: string;
  title: string;
  handle: string;
  vendor: string;
  status: string;
  totalInventory: number | null;
  featuredMedia: { preview: { image: { url: string; altText: string | null } | null } | null } | null;
  priceRangeV2: {
    minVariantPrice: { amount: string; currencyCode: string };
    maxVariantPrice: { amount: string };
  };
  variants: { nodes: { availableForSale: boolean; compareAtPrice: string | null }[] };
};

function toSliderProduct(p: ProductNode): SliderProduct {
  const image = p.featuredMedia?.preview?.image ?? null;
  const min = p.priceRangeV2.minVariantPrice;
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    vendor: p.vendor,
    status: p.status,
    imageUrl: image?.url ?? null,
    imageAlt: image?.altText ?? p.title,
    price: min.amount,
    compareAtPrice: p.variants.nodes[0]?.compareAtPrice ?? null,
    priceVaries: Number(p.priceRangeV2.maxVariantPrice.amount) > Number(min.amount),
    currencyCode: min.currencyCode,
    available: p.variants.nodes.some((v) => v.availableForSale),
    totalInventory: p.totalInventory,
  };
}

async function gql<T>(admin: AdminClient, query: string, variables?: Record<string, unknown>): Promise<T> {
  const response = await admin.graphql(query, { variables });
  const json = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join("; "));
  if (!json.data) throw new Error("Empty response from Shopify");
  return json.data;
}

/** One page of the merchant's products, optionally filtered by a search term. */
export async function searchProducts(admin: AdminClient, opts: { search?: string; after?: string | null }) {
  // Remove characters that have a meaning in Shopify search syntax.
  const term = (opts.search ?? "").replace(/[\\":()*]/g, " ").trim().slice(0, 100);
  const query = [term, "status:active,draft"].filter(Boolean).join(" ");

  const data = await gql<{
    products: { nodes: ProductNode[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
  }>(
    admin,
    `#graphql
      ${PRODUCT_FIELDS}
      query SliderProducts($first: Int!, $after: String, $query: String) {
        products(first: $first, after: $after, query: $query, sortKey: TITLE) {
          nodes { ...SliderProductFields }
          pageInfo { hasNextPage endCursor }
        }
      }`,
    { first: 20, after: opts.after || null, query },
  );
  return {
    products: data.products.nodes.map(toSliderProduct),
    pageInfo: data.products.pageInfo,
  };
}

/** Current data for the selected products, in the saved order. Deleted products are skipped. */
export async function getProductsByIds(admin: AdminClient, ids: string[]): Promise<SliderProduct[]> {
  if (!ids.length) return [];
  const data = await gql<{ nodes: (ProductNode | null)[] }>(
    admin,
    `#graphql
      ${PRODUCT_FIELDS}
      query SliderSelectedProducts($ids: [ID!]!) {
        nodes(ids: $ids) { ...SliderProductFields }
      }`,
    { ids },
  );
  return data.nodes.filter((n): n is ProductNode => Boolean(n && n.id)).map(toSliderProduct);
}

// ---------------- save (database + metafields) ----------------

type UserError = { field?: string[] | null; message: string };

/**
 * Saves the configuration for this shop:
 *  1. writes the app-data metafields the storefront reads,
 *  2. then stores the same data in our database.
 * If Shopify rejects the metafields, nothing is saved and the error is returned.
 */
export async function saveSlider(admin: AdminClient, shop: string, rawConfig: unknown, rawIds: unknown) {
  const config = sanitizeConfig(rawConfig);
  const productIds = sanitizeProductIds(rawIds);

  const { currentAppInstallation } = await gql<{ currentAppInstallation: { id: string } }>(
    admin,
    `#graphql
      query SliderAppInstallation { currentAppInstallation { id } }`,
  );
  const ownerId = currentAppInstallation.id;

  const metafields: Record<string, string>[] = [
    { ownerId, namespace: METAFIELD_NAMESPACE, key: "config", type: "json", value: JSON.stringify(config) },
  ];
  if (productIds.length) {
    metafields.push({
      ownerId,
      namespace: METAFIELD_NAMESPACE,
      key: "products",
      type: "list.product_reference",
      value: JSON.stringify(productIds),
    });
  }

  const set = await gql<{ metafieldsSet: { userErrors: UserError[] } }>(
    admin,
    `#graphql
      mutation SliderSaveMetafields($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields { key }
          userErrors { field message }
        }
      }`,
    { metafields },
  );
  if (set.metafieldsSet.userErrors.length) {
    throw new Error(set.metafieldsSet.userErrors.map((e) => e.message).join("; "));
  }

  // No products selected -> remove the products metafield (an empty list is not allowed).
  if (!productIds.length) {
    const del = await gql<{ metafieldsDelete: { userErrors: UserError[] } }>(
      admin,
      `#graphql
        mutation SliderClearProducts($metafields: [MetafieldIdentifierInput!]!) {
          metafieldsDelete(metafields: $metafields) {
            deletedMetafields { key }
            userErrors { field message }
          }
        }`,
      { metafields: [{ ownerId, namespace: METAFIELD_NAMESPACE, key: "products" }] },
    );
    if (del.metafieldsDelete.userErrors.length) {
      throw new Error(del.metafieldsDelete.userErrors.map((e) => e.message).join("; "));
    }
  }

  const row = await db.sliderConfig.upsert({
    where: { shop },
    create: { shop, settings: JSON.stringify(config), productIds: JSON.stringify(productIds) },
    update: { settings: JSON.stringify(config), productIds: JSON.stringify(productIds) },
  });

  return { config, productIds, savedAt: row.updatedAt.toISOString() };
}

export type { SliderConfig };
