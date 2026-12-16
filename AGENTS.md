# Project rules
- Seasonal Christmas presentation uses semantic festive tokens and CSS ornamentation, preserving the logo and dark luxury identity; activate it with the shared promotion window so it ends with the sale.
- Keep dated promotions and delivery cutoffs in `src/lib/offers.ts` so every storefront display shares the same eligibility and expiration.
- Use the shared seasonal quantity tiers for bundle displays and the picker's expandable maximum tier so temporary choices restore with promotion expiry.
- Apply the active seasonal Shopify discount code to new and existing carts; use Shopify's returned allocations for payable cart totals so estimates cannot masquerade as actual discounts.
- Stock displays use Storefront variant quantityAvailable and availableForSale; retry without inventory on scope denial so unavailable permissions never break the catalog or create fake counts.