# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## Business listings and Google Maps

Business setup and booking requests are currently stored in the signed-in browser's local storage; they are not yet synced to a server. Each of the 13 venue categories has its own setup fields and booking flow. Business owners can rename, add, enable/disable, and set the price of services, room/ticket options, packages, menu items, and extras; disabled offers are hidden from customers.

To select a business location on Google Maps, set `VITE_GOOGLE_MAPS_API_KEY` in the root `.env` file. In Google Cloud, enable Maps JavaScript API and Places API (New), configure billing, and restrict the key to the app's allowed HTTP referrers and APIs. See Google's [Place Autocomplete widget guide](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new) for setup and usage details. Copy the variable name from `.env.example`; do not commit the key. A business cannot be created until a Google Maps place with coordinates has been selected.

## Super Admin, ads, and category requests

1. Copy `VITE_SUPER_ADMIN_EMAIL=SIZNING_GMAIL@gmail.com` into the root `.env` and replace the placeholder with the administrator's exact Google/Supabase sign-in email. This Vite value controls only the client navigation and route guard; it is not database authorization.
2. Apply `supabase/migrations/super_admin_monetization.sql` after the core BookNow schema migration.
3. In the Supabase SQL editor, promote the matching account after it has signed in once:

   ```sql
   select public.promote_super_admin('YOUR_ADMIN_EMAIL@gmail.com');
   ```

   Replace the email before running. The migration's RLS policies and privileged RPCs use this database role. Never place a Supabase `service_role` key in a `VITE_` variable.
4. Configure `VITE_TELEGRAM_BOT_USERNAME` to the bot username (without or with `@`) for order deep links. Ad orders are priced and created server-side as pending; the link is a payment-bot foundation, not a live payment/invoice integration. Admin approval activates the paid placement. A future bot webhook must use a server-side secret and may call `approve_ad_order` with its service-role JWT only after independently verifying Telegram payment.

## Telegram bot login and webhook

1. Apply `supabase/migrations/telegram_bot_auth.sql`. Login challenge rows are intentionally protected by RLS and accessible only to the server-side service role; do not disable RLS or grant `anon`/`authenticated` access to these bearer tokens.
2. In Vercel Project Settings, configure `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` as server-only variables. Also configure `VITE_SUPABASE_URL` and either `VITE_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_ANON_KEY` for the serverless function. Add `BOOKNOW_ALLOWED_ORIGINS` as a comma-separated list if the site uses additional domains. The service-role key and Telegram bot token must never use a `VITE_` name or be included in client code. Use a high-entropy webhook secret containing only letters, digits, `_`, or `-`.
3. Register the webhook once, substituting the server-side values without committing them:

   ```text
   https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://booknow-co.vercel.app/api/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>
   ```

4. The Login page creates a short-lived, random challenge through `/api/telegram`; the bot approves it from a verified webhook update, and the server exchanges it for a one-time Supabase Auth magic-link token. For local testing, use `vercel dev` so `/api/telegram` is available; plain `vite` does not run Vercel functions.

## Repairing app permissions and tables

Apply `supabase/migrations/fix_all_permissions.sql` after `supabase/migrations/final_complete_backend.sql` if business, booking, chat, or profile writes fail. The repair preserves row-level security and grants access to the owning authenticated user and related participants only. Do not disable RLS or make receipts public; doing so would expose customer profile, booking, chat, and payment data. Business images and avatars are publicly readable; receipt uploads remain private and scoped to the authenticated owner.

Apply `supabase/migrations/20261225161100_business_approval_status.sql` and `supabase/migrations/20261225161200_business_profile_insert_policy.sql` after the backend migration to enable the streamlined business form’s approved status and safe self-profile upsert.

The initial ad price schedule is 10,000 UZS / 7 days, 40,000 UZS / 30 days, and 520,000 UZS / 365 days. The admin revenue metric is accepted booking value, not platform commission or verified cash collected.
