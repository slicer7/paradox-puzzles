# Project rules
- Seasonal Christmas presentation uses semantic festive tokens and CSS ornamentation, preserving the logo and dark luxury identity; activate it with the shared promotion window so it ends with the sale.
- Keep dated promotions and delivery cutoffs in `src/lib/offers.ts` so every storefront display shares the same eligibility and expiration.
- Use the shared seasonal quantity tiers for bundle displays and the picker's expandable maximum tier so temporary choices restore with promotion expiry.
- Apply the active seasonal Shopify discount code to new and existing carts; use Shopify's returned allocations for payable cart totals so estimates cannot masquerade as actual discounts.
- Stock displays use Storefront availableForSale for sold out and fill missing counts from the public `stock-levels` edge function (the storefront token lacks inventory scope); a failed lookup leaves counts unknown, never fake.
- Shopify Admin token logic lives in `supabase/functions/_shared/shopify-admin.ts` so every function shares one credential path.