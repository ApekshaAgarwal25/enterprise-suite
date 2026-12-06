# Deploying HRMS to Vercel + Your Own Supabase

This project is currently wired to Lovable Cloud's managed Supabase so the in-editor preview keeps working. To ship it to **your** Vercel project backed by **your** Supabase project (with GitHub auto-deploy), follow the steps below in order.

---

## 1. Provision your Supabase project

1. Create a project at https://supabase.com → note the **Project URL** and **anon/publishable key** (Settings → API).
2. Copy the **service_role key** as well (server-only, never commit it).
3. Open Settings → API → **Data API** and confirm the `public` schema is exposed.

## 2. Apply the database schema

The schema lives in `supabase/migrations/`. Two ways to run it:

**Option A — Supabase CLI (recommended, version-controlled):**
```bash
npm i -g supabase
supabase login
supabase link --project-ref <YOUR_PROJECT_REF>
supabase db push
```

**Option B — SQL Editor:** open each file in `supabase/migrations/` in order and paste into Supabase Dashboard → SQL Editor → Run.

This creates:
- `profiles` and `user_roles` tables
- `app_role` enum (`admin`, `hr`, `manager`, `employee`, `recruiter`)
- `has_role()` security-definer function
- `handle_new_user()` trigger that auto-creates a profile + default `employee` role on signup
- RLS policies + GRANTs

After running, in the Supabase dashboard go to **Authentication → Hooks / Triggers** and verify the trigger `on_auth_user_created` on `auth.users` exists. If the migration didn't attach it (some Supabase projects restrict trigger creation on `auth.users`), run this one-liner in SQL Editor:

```sql
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

## 3. Configure Supabase Auth

- **Authentication → URL Configuration**
  - Site URL: `https://<your-vercel-domain>`
  - Redirect URLs: add both `https://<your-vercel-domain>/**` and `http://localhost:3000/**`
- **Authentication → Providers → Email**: enabled (default). Disable "Confirm email" only if you want instant sign-in.
- **Authentication → Providers → Google**:
  1. Create OAuth client in Google Cloud Console → Credentials → OAuth client ID → Web application.
  2. Authorized redirect URI: `https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback`
  3. Paste Client ID + Secret into Supabase's Google provider config → Enable.

## 4. Code change: swap the Lovable OAuth broker for native Supabase OAuth

The current Google button uses `@lovable.dev/cloud-auth-js` (a Lovable Cloud broker). On your own Supabase, replace the handler in `src/routes/auth.tsx`:

```ts
// Replace the existing handleGoogle with:
const handleGoogle = async () => {
  setLoading(true);
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/dashboard` },
  });
  if (error) {
    setLoading(false);
    toast.error("Google sign-in failed");
  }
};
```

And remove the `import { lovable } from "@/integrations/lovable/index";` line. You can also delete `src/integrations/lovable/` and uninstall `@lovable.dev/cloud-auth-js`.

## 5. Configure Vercel

1. Push the GitHub repo to your account (already done via Lovable's GitHub sync).
2. In Vercel → **Add New Project** → import the repo.
3. **Framework Preset:** Other (TanStack Start's Vite build outputs a Node/edge server; Vercel auto-detects from `vite build`).
4. **Build command:** `bun run build` (or `npm run build`)
5. **Output directory:** leave default
6. **Environment variables** (Production + Preview):

   | Name | Value | Notes |
   |---|---|---|
   | `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` | client-visible |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | your anon key | client-visible |
   | `VITE_SUPABASE_PROJECT_ID` | `<ref>` | client-visible |
   | `SUPABASE_URL` | same as above | server fns |
   | `SUPABASE_PUBLISHABLE_KEY` | same as above | server fns |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key | server-only, NEVER prefix with VITE_ |

7. Click **Deploy**. Every push to `main` auto-deploys; PRs get preview URLs.

## 6. Adjust the server runtime target (if Vercel build fails)

This project's Vite config defaults to Cloudflare Workers (Lovable's hosting). For Vercel, set the Nitro preset to `vercel`. Edit `vite.config.ts`:

```ts
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: { server: { entry: "server" } },
  nitro: { preset: "vercel" },   // ← add this
});
```

If Vercel reports "no output directory", also add to your Vercel project settings → Build & Output:
- Output Directory: `.vercel/output`

## 7. Local development against your Supabase

Create `.env.local` (gitignored) with the same six env vars from step 5, then:

```bash
bun install
bun run dev
```

## 8. Verify

After the first Vercel deploy:
1. Visit `https://<your-vercel-domain>/auth` → sign up with email → confirm you land on `/dashboard`.
2. In Supabase Dashboard → Table Editor → `profiles` and `user_roles` → row should exist for the new user with role `employee`.
3. Try Google sign-in.

## Ongoing workflow

- Build features in the Lovable editor → commits auto-push to GitHub → Vercel auto-deploys.
- New DB changes: Lovable creates a migration file under `supabase/migrations/`. Run `supabase db push` (or paste in SQL editor) against your Supabase project to keep schemas in sync. You can automate this with a GitHub Action.

---

## What stays Lovable-Cloud-specific (and what to swap)

| File | Status | Action |
|---|---|---|
| `src/integrations/supabase/client.ts` | ✅ Works with any Supabase | None — reads `VITE_SUPABASE_*` env |
| `src/integrations/supabase/auth-middleware.ts` | ✅ Works | None |
| `src/integrations/supabase/auth-attacher.ts` | ✅ Works | None |
| `src/integrations/supabase/client.server.ts` | ✅ Works | None — reads `SUPABASE_SERVICE_ROLE_KEY` |
| `src/integrations/lovable/index.ts` | ❌ Lovable Cloud only | Delete after step 4 |
| `supabase/config.toml` | Lovable-managed | Ignored by your Supabase; safe to keep |
