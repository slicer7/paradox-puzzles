# Paradox Puzzles storefront

## Bundle discounts

The site *advertises* the deal (`src/lib/offers.ts`), but **Shopify applies it**. Both must match.
Set these up once in Shopify Admin → **Discounts → Create discount**:

1. **Free shipping on 2+ boxes** — type *Free shipping*, method *Automatic*, countries *United States*,
   minimum purchase requirement *Minimum quantity of items: 2*. Under *Combinations* tick *Product discounts*.
2. **10% off 3+ boxes** — type *Amount off order*, method *Automatic*, value *10%*,
   minimum purchase requirement *Minimum quantity of items: 3*. Under *Combinations* tick *Shipping discounts*.

Because both use "quantity of items", any mix of boxes counts. The cart page shows the discount Shopify
actually applied, so if the "Bundle discount" line is missing, the Shopify discount isn't active.

Single-box shipping uses the shipping rates in Shopify Admin → Settings → Shipping and delivery.

## Christmas sale

The 2026 Christmas sale is 50% off all items through December 25 at 11:59:59 p.m. US Eastern time.
Shopify price rule `1569870348376` / code `CHRISTMAS50` applies to every product with no minimum.
The storefront automatically attaches the code to new and existing carts, replacing other codes
while the sale is active to avoid stacking. The usual 10% off 3+ offer resumes after expiration.
Shipping rates remain controlled by Shopify, including paid Priority/Express upgrades.

## Christmas banner

`HOLIDAY` in `src/lib/offers.ts` — order by December 17 for Christmas delivery; the delivery banner hides after that date independently of the sale.

## Product extras (set in /admin)

- **Difficulty** and **typical solve time** are stored as Shopify tags (`difficulty-3`, `solve-time-15`).
- **Photos & videos**: the first item is the main one. A video marked *solution* is hidden from the gallery
  and only shown under "Stuck? Watch the solution".
- The product gallery shows exactly the product's media in Shopify, in Shopify's order. To add the exploded-view
  animation, upload the video to the product in Shopify (renders are kept outside the repo).

---

# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
