# Recipe and Meal Planner

Next.js + Supabase + Vercel project generated from the SRS (v1.2). Everything runs on free tiers and **no domain is needed**.

Working now: Register, Sign in, Forgot password, Reset password, recipe search and details, weather suggestions, drink suggestions and a health check.
The other endpoints return 501 until you build them (see `app/api/v1/...`).

---

## 1. Run it on your computer

1. `npm install` (only if you cloned the repo; the setup script already did it)
2. Fill in `.env.local` (steps 2 to 4 below tell you where each value comes from)
3. `npm run check-env` shows what is still missing
4. `npm run dev` then open http://localhost:3000
5. Try: http://localhost:3000/api/v1/recipes?q=chicken and http://localhost:3000/api/v1/health

## 2. Supabase (database and login)

1. Create a free project at https://supabase.com (remember the database password).
2. **Project settings > API**: copy the Project URL, the `anon` key and the `service_role` key into `.env.local`.
   The service role key is secret: never put it in browser code or on GitHub.
3. **SQL Editor > New query**: paste `supabase/migrations/0001_init.sql` and click Run.
   Check **Table Editor**: you should see profiles, favorites, meal_plans, meal_plan_items, pantry_items, grocery_checks, api_cache.
4. **Authentication > URL Configuration**
   - Site URL: `http://localhost:3000` for now (change it to your Vercel URL after deploying).
   - Redirect URLs: add `http://localhost:3000/**` and later `https://YOUR-APP.vercel.app/**`.
5. **Authentication > Sign In / Providers > Email**: keep "Confirm email" ON (FR-01 needs the verification email).
6. Do the Gmail step below, otherwise registration and reset emails will only reach your Supabase team members (about 2 per hour).

## 3. Gmail SMTP (free email, no domain)

The group uses one Gmail address as the sender for the website emails and for Supabase Auth emails.

1. Use a Gmail account for the project (a new one is best, not a personal one).
2. Turn on **2-Step Verification**: https://myaccount.google.com/security
3. Create an **app password**: Google Account > Security > 2-Step Verification > App passwords (or search "App passwords"). Name it "Recipe Planner" and copy the 16 characters (spaces do not matter).
   If you do not see "App passwords", 2-Step Verification is off, or the account is a school/work account that blocks it.
4. Put them in `.env.local`: `GMAIL_USER=yourname@gmail.com` and `GMAIL_APP_PASSWORD=xxxxxxxxxxxxxxxx`.
5. Test: `npm run test-email` (add `-- someone@example.com` to send to another address).
   Error 535 means a wrong app password or 2-Step Verification is off.
6. In Supabase: **Authentication > Emails > SMTP Settings > Enable custom SMTP**
   - Sender email: your Gmail address, Sender name: Recipe Planner
   - Host: `smtp.gmail.com`, Port: `465`
   - Username: your Gmail address, Password: the app password
7. Test registration and "Forgot password" with an email you can read. Check the spam folder.

Limits to remember: a personal Gmail account sends about 500 emails per day, messages come from the Gmail address, and changing the Google account password cancels the app password (create a new one).

## 4. Other keys

- **USDA**: free key at https://fdc.nal.usda.gov/api-key-signup -> `USDA_API_KEY`
- **TheMealDB / TheCocktailDB**: key `1` is the free test key (already set). Check each provider's terms before a public release.
- **Open Food Facts**: no key; edit `OFF_USER_AGENT` with your app name and email.
- **Open-Meteo**: no key.

## 5. Deploy on Vercel (free Hobby plan)

1. Push the project to GitHub (`.env.local` is ignored by git, so your secrets stay local):
   ```
   git add -A
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOU/recipe-meal-planner.git
   git push -u origin main
   ```
2. Check the build first: `npm run build`
3. https://vercel.com > **Add New > Project** > import the GitHub repo (Framework: Next.js is detected automatically).
4. Before clicking Deploy, open **Environment Variables** and add every line from `.env.local`
   (or run `npx vercel login`, `npx vercel link`, then `.\scripts\push-env-to-vercel.ps1 -SiteUrl https://YOUR-APP.vercel.app` after the first deploy).
   Set `NEXT_PUBLIC_SITE_URL` to your Vercel address, not localhost.
5. Click **Deploy**. When it finishes, copy the address (for example `https://recipe-meal-planner.vercel.app`).
6. Back in Supabase **Authentication > URL Configuration**: set Site URL to the Vercel address and add `https://YOUR-APP.vercel.app/**` to Redirect URLs.
7. If you added or changed environment variables after the first deploy, redeploy (Vercel > Deployments > ... > Redeploy).
8. Test the live site:
   - `https://YOUR-APP.vercel.app/api/v1/health` shows every setting as true
   - `https://YOUR-APP.vercel.app/api/v1/recipes?q=chicken`
   - Register, confirm the email, sign in, Forgot password

Hobby plan notes: it is for personal, non-commercial projects. Pushing to `main` deploys automatically. There is no scheduled job in this project, so no cron setup is needed.

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| "Email address not authorized" when registering | Custom SMTP is not enabled in Supabase (step 3.6) |
| Email never arrives | Check spam; check Gmail app password with `npm run test-email`; Gmail daily limit reached |
| Reset link says expired or shows "Open this page from the link" | Links work once and expire in 1 hour; open it in the same browser that requested it |
| Redirect goes to localhost after deploy | Update Site URL and Redirect URLs in Supabase, and `NEXT_PUBLIC_SITE_URL` in Vercel, then redeploy |
| API returns 500 on Vercel | Open `/api/v1/health`; any `false` means that variable is missing in Vercel |
| Site stopped working after a quiet period | Free Supabase projects pause when idle: open the dashboard and restore the project before demos |
| Recipe search returns 502 | The external API timed out (8 s); try again, results are cached after the first success |

## 7. Suggested build order

1. Account: finish profile, change password, delete account (FR-04), add a route guard that redirects signed-out users to `/login`.
2. Recipes: favorites (FR-07), recipe details with USDA nutrition (FR-06).
3. Planner: weekly plan (FR-08) and nutrition summary (FR-09).
4. Grocery list (FR-10) and pantry with barcode (FR-11).
5. Email me this plan (FR-12), weather and drink suggestions in the UI (FR-13, FR-14).

## Where things are

- `app/api/v1/...`: own REST API (SRS 7.3). Files that return 501 are waiting for you.
- `lib/services/`: one module per provider: TheMealDB, TheCocktailDB, USDA, Open Food Facts, Open-Meteo, Gmail SMTP.
- `lib/email/plan-email.ts`: builds the plan email.
- `lib/supabase/`: browser, server and admin (service role) clients.
- `supabase/migrations/`: database schema and Row Level Security.
- `scripts/`: `check-env`, `test-email`, `push-env-to-vercel.ps1`.