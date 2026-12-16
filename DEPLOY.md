# Deploy Passage to DigitalOcean (mypassage.io)

Passage runs as **two App Platform components** behind one domain:

| Component | Role |
|-----------|------|
| **web** (static site) | Vite build → `dist/` at `https://mypassage.io` |
| **api** (Node service) | Express API at `https://mypassage.io/api/*` |

Stripe and Printful stay in **mock mode** until you add keys (no code changes needed).

**Storage note:** App Platform no longer supports persistent volume mounts in the app spec. Print design uploads use ephemeral disk (`DATA_DIR=/tmp/passage-data`) and can be cleared on redeploy. Add Spaces later if you need durable files.

---

## 1. Create the app on DigitalOcean

1. Sign in at [cloud.digitalocean.com](https://cloud.digitalocean.com).
2. **Apps** → **Create App** → **GitHub** → authorize → select **`treybouchay/passage`**, branch **`main`**.
3. When asked for resources, choose **Edit your app spec** and paste the contents of [`.do/app.yaml`](.do/app.yaml), or upload that file.
4. Confirm components:
   - Static site `web` (root, build `npm ci && npm run build`, output `dist`)
   - Service `api` (source dir `server`, port `3001`, volume `passage-data` mounted at `/data`)
5. **Create Resources** and wait for the first deploy.

---

## 2. Connect mypassage.io

1. In the app → **Settings** → **Domains**, add **`mypassage.io`** and **`www.mypassage.io`** (already in the spec).
2. DigitalOcean shows DNS records (usually **CNAME** for `www` and **A/ALIAS** for apex).
3. At your domain registrar (where you bought `mypassage.io`), add those records.
4. Wait for DNS + SSL (often 15–60 minutes). The app URL will work before the custom domain propagates.

---

## 3. Environment variables (API service)

In **Apps → passage → api → Settings → Environment variables**:

| Variable | Required now | Value |
|----------|----------------|-------|
| `CLIENT_ORIGIN` | Yes | `https://mypassage.io` |
| `DATA_DIR` | Yes | `/tmp/passage-data` (ephemeral; see storage note above) |
| `NODE_ENV` | Yes | `production` |
| `TICKETMASTER_API_KEY` | Yes (for concerts) | Free key from [Ticketmaster developers](https://developer.ticketmaster.com/products-and-docs/apis/getting-started/) |
| `STRIPE_SECRET_KEY` | Later | Live/test secret when enabling payments |
| `STRIPE_WEBHOOK_SECRET` | Later | From Stripe webhook endpoint |
| `PRINTFUL_API_KEY` | Later | Printful API key |
| `MOCK_PAYMENTS` | Optional | Leave unset (mock when no Stripe key) |
| `MOCK_PRINTFUL` | Optional | Leave unset (mock when no Printful key) |

**Do not** set `VITE_API_URL` on the static site in production — leave it empty so the browser calls `/api` on the same origin.

Redeploy after changing env vars.

### Already have a static-only Passage app?

Your live site is static today (`/api/health` returns 404). Concerts and nearby shows need the **api** service:

1. App → **Settings** → **App Spec** → **Edit**
2. Replace with [`.do/app.yaml`](.do/app.yaml) (keeps your domain; adds `api` + volume + `/api` routing)
3. On the **api** component, set `CLIENT_ORIGIN`, `DATA_DIR=/data`, and `TICKETMASTER_API_KEY`
4. Save / redeploy
5. Confirm `https://mypassage.io/api/health` returns `{ "ok": true }`

Get a free Ticketmaster Discovery key (the public sample key is rate-limited and will fail in production).

---

## 4. Verify

- `https://mypassage.io` — app loads, passages / prayer / music work (data in browser localStorage).
- `https://mypassage.io/api/health` — JSON with `"ok": true`.
- Print checkout — works in **mock** mode (no charge) until Stripe is configured.

---

## 5. Enable Shopify checkout (prints — preferred)

Passage keeps the framed preview editor; Shopify handles payment (Shop Pay / familiar checkout). Printful fulfillment stays on your API.

1. Create a Shopify store (development store is fine for testing).
2. **Settings → Apps and sales channels → Develop apps → Create an app**
   - Allow Admin API scopes: `write_draft_orders`, `read_draft_orders`, `read_orders`, `write_orders` (as needed)
   - Install app → copy **Admin API access token**
3. Set on the **api** component:
   - `SHOPIFY_STORE_DOMAIN` = `your-store.myshopify.com`
   - `SHOPIFY_ADMIN_ACCESS_TOKEN` = `shpat_…`
   - `CHECKOUT_PROVIDER=shopify` (optional; auto-selects Shopify when the two above are set)
4. **Settings → Notifications → Webhooks** (or app webhooks) → add:
   - URL: `https://mypassage.io/api/webhooks/shopify`
   - Event: **Order payment** / `orders/paid`
   - Copy the webhook signing secret → `SHOPIFY_WEBHOOK_SECRET`
5. Redeploy. Health should show `"checkoutProvider":"shopify"`.
6. Place a test order from Passage → you should land on a Shopify invoice/checkout page.

Stripe can remain configured as a fallback (`CHECKOUT_PROVIDER=stripe`) but is not required once Shopify works.

---

## 6. Enable Stripe (optional fallback)

1. [Stripe Dashboard](https://dashboard.stripe.com) → **Developers → Webhooks** → add endpoint:
   - URL: `https://mypassage.io/api/webhooks/stripe`
   - Events: `checkout.session.completed`
2. Set on the **api** component:
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
3. Set `CHECKOUT_PROVIDER=stripe` if Shopify is also configured and you want Stripe instead.
4. Test in **Test mode** before going live.

---

## 7. Enable Printful later

1. Create a [Printful](https://www.printful.com) store and API key.
2. Set `PRINTFUL_API_KEY` on the api component.
3. Fill in `PRINTFUL_VARIANTS` in `server/src/config.ts` with real catalog variant IDs (size × frame).
4. Test a mock-payment order end-to-end before turning on live checkout.
5. Optional: `PRINTFUL_AUTO_CONFIRM=true` to submit Printful orders automatically (otherwise drafts).

---

## 8. Costs (rough)

- **Static site**: low / often free tier eligible.
- **API** (`basic-xxs`): ~$5/mo.
- **Volume** (1 GB): ~$1/mo.
- **Domain**: registrar only (you already own `mypassage.io`).

---

## 9. Deploy updates

Pushes to **`main`** auto-deploy if `deploy_on_push: true` (default in spec).

Manual redeploy: App → **Actions** → **Force rebuild and deploy**.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| API 404 on `/api/*` (or `Cannot GET /health`) | Ingress must use `preserve_path_prefix: true` on the api rule so `/api` is not stripped |
| Double-prefix works (`/api/api/health` OK, `/api/health` 404) | Same fix — path prefix was stripped |
| CORS errors | `CLIENT_ORIGIN` must exactly match `https://mypassage.io` |
| Print designs lost after redeploy | Confirm volume mounted at `/data` and `DATA_DIR=/data` |
| Stripe webhook fails | URL must be public HTTPS; use raw body route (already configured) |
