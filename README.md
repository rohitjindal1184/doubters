# Doubters

An iOS and Android app. Post your New Year resolution, AI predicts the day you'll quit, and your friends pick their own date. Every day you check in, you outlast another doubter.

The app is built with Expo, so one codebase makes both the iOS and Android builds. It talks to a small backend (Vercel functions plus a Supabase database) that saves pools and friends' picks and keeps the AI key off the phone. The backend also serves one small web page: the pool link that friends open to pick a date without installing the app.

## How it fits together

| Part | Where | What it does |
| --- | --- | --- |
| App screens | `src/app/` (Expo Router) | `index.tsx` start a pool, `p/[id].tsx` owner view and friend pick view, `privacy.tsx`, `support.tsx` |
| API | `api/index.ts` → `api/_lib/core.ts` | Pools, picks, check-ins, remove and report. Served at `/api/v1/...` |
| AI card | `api/_lib/predict.ts` | Survival odds, predicted quit date, roast and tip. Falls back to an offline version with no key or on any error |
| Share images | `api/og.ts` | 1200x630 link preview, or `?size=story` for a 1080x1920 Stories image |
| Pool link previews | `api/page.ts` | Serves `/p/<id>` with that pool's preview tags |
| Data | `supabase/schema.sql` | Tables: pools, picks, checkins, events |

Ownership works without accounts: creating a pool returns a secret owner token, stored only on that device. Picks are a first name and a date, with no free text. Owners can remove picks, anyone can report one, and three reports hide it.

## Run it locally

```bash
npm install
npm run build:web          # exports the web app to dist/
npm run dev:server         # http://localhost:8787, API + web app
```

With no Supabase settings, local data goes to `.data/db.json`. With no Anthropic key, the AI card uses the offline version. For the real AI card locally: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`

For the native app in development: `npx expo start`, with `EXPO_PUBLIC_SITE_URL` pointing at a deployed API.

## Build and submit the app

1. Set `EXPO_PUBLIC_SITE_URL` in `eas.json` to the backend domain (see the backend setup below). Run `npx eas-cli@latest init` once to link the app to your Expo account.
2. Bundle ID and Android package are `ai.appveda.doubters` (change in `app.json` if you prefer another).
3. iOS: `npx eas-cli@latest build -p ios --profile production`, then `npx eas-cli@latest submit -p ios --latest`.
4. Android: `npx eas-cli@latest build -p android --profile production`, then `npx eas-cli@latest submit -p android --latest`. New personal Play accounts need a 14-day closed test with 12 testers before production.
5. App Store Connect: privacy policy URL `https://<domain>/privacy`, support URL `https://<domain>/support`. Data collected: name and other user content (resolutions, picks), not linked to identity, not used for tracking.

## Set up the backend the app needs (about 20 minutes)

1. **Supabase:** create a project, open the SQL editor, run `supabase/schema.sql`. Copy the project URL and the service role key (Settings → API).
2. **Anthropic API key:** create a key in the Claude Console and set a monthly spend limit on it. The default model is `claude-opus-5-6` with low effort, with a server-side refusal fallback turned on. Set `ANTHROPIC_MODEL` to use another model. Claude Opus 5.6 needs 30-day data retention on your API organization; under zero data retention, set `ANTHROPIC_MODEL=claude-opus-5-5`.
3. **Vercel:** import this repo. Framework preset: Other (the build command and output folder come from `vercel.json`). Add these environment variables:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |
| `ANTHROPIC_API_KEY` | Your API key |
| `EXPO_PUBLIC_SITE_URL` | Your public site, such as `https://doubters.app` |
| `ANTHROPIC_MODEL` | Optional |

4. Add your domain in Vercel, then redeploy so `EXPO_PUBLIC_SITE_URL` is baked into the build.
5. Check: open `https://<domain>/api/v1/pools/test` and you should get a "does not exist" message, which means the API is up.

## Store listing text

- **Name:** Doubters: Resolution Tracker
- **Subtitle:** Friends guess when you'll quit
- **Keywords:** new year,resolution,2027,goals,habit,streak,accountability,friends,challenge,motivation,tracker,quit
- **Promo text:** Your friends think you'll quit by February. Prove them wrong.
- **Description:** Post your New Year resolution and AI predicts the exact day you'll quit. Send the link to your friends and they pick their own date, no app needed. Check in every day to keep your streak and watch yourself outlast your doubters one by one. Just for fun: no money, no bets, only bragging rights.

## Not in v1

Universal links (pool links opening the app directly; needs your Apple Team ID and domain), home screen widget, accounts and sign-in, a paywall, group pools, push notifications to friends who picked. Reminders and "outlasted" alerts are local notifications on the owner's phone.
