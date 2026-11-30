import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

/**
 * Mandatory compliance webhooks (required for every App Store app):
 *   customers/data_request, customers/redact, shop/redact
 *
 * `authenticate.webhook` checks the HMAC signature. If it is invalid it
 * throws a 401 response, which is what Shopify requires.
 *
 * The Product Slider stores NO customer data. We only keep the shop's login
 * session (`Session`) and its slider settings (`SliderConfig`), so:
 *   - customers/data_request -> nothing to report
 *   - customers/redact       -> nothing to delete
 *   - shop/redact            -> delete that shop's sessions and slider settings
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} compliance webhook for ${shop}`);

  if (topic === "SHOP_REDACT") {
    await db.session.deleteMany({ where: { shop } });
    await db.sliderConfig.deleteMany({ where: { shop } });
  }

  return new Response(null, { status: 200 });
};
