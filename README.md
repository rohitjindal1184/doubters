# Doubters

An iOS and Android app. Post your New Year resolution, AI predicts the day you'll quit, and your friends pick their own date in the app with your pool code. Every day you check in, you outlast another doubter.

The app is built with Expo, so one codebase makes both store builds. It needs a small backend (Vercel functions plus a Supabase database) to save pools and friends' picks and to keep the AI key off the phone. The backend also hosts the privacy and support pages the stores ask for, and the page a shared pool link opens: it shows the code and buttons to open or download the app.

## How it fits together

| Part | Where | What it does |
| --- | --- | --- |
| App screens | `src/app/` (Expo Router) | `index.tsx` start a pool or enter a friend's code, `p/[id].tsx` owner view and friend pick view, `privacy.tsx`, `support.tsx` |
| API | `api/index.ts` → `api/_lib/core.ts` | Pools, picks, check-ins, remove and report, at `/api/v1/...` |
| AI card | `api/_lib/predict.ts` | Survival odds, predicted quit date, roast and tip. Falls back to an offline version with no key or on any error |
| Share images | `api/og.ts` | 1200x630 link preview, or `?size=story` for the 1080x1920 image the app shares |
| Pool link page | `api/page.ts` → `api/_lib/meta.ts` | `/p/<code>`: the pool, its code, "open the app" and store buttons |
| Store pages | `public-site/` | Home, `/privacy`, `/support` |
| Data | `supabase/schema.sql` | Tables: pools, picks, checkins, events |

Pool codes are 6 characters, uppercase, with no look-alike characters. Ownership works without accounts: creating a pool returns a secret owner token, stored only on that phone. Picks are a first name and a date, with no free text. Owners can remove picks, anyone can report one, and three reports hide it. Reminders and "you outlasted Sam" alerts are local notifications.

## Run it locally

```bash
npm install
npm run dev:server         # API and pages at http://localhost:8787
EXPO_PUBLIC_SITE_URL=http://<your-computer-ip>:8787 npx expo start
```

With no Supabase settings, local data goes to `.data/db.json`. With no Anthropic key, the AI card uses the offline version. For the real AI card locally: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`

## 1. Set up the backend (about 20 minutes)

1. **Supabase:** create a project, open the SQL editor, run `supabase/schema.sql`. Copy the project URL and the service role key (Settings → API).
2. **Anthropic API key:** create a key in the Claude Console and set a monthly spend limit on it. The default model is `claude-opus-5-6` at low effort, with a server-side refusal fallback. Set `ANTHROPIC_MODEL` to use another. Claude Opus 5.6 needs 30-day data retention on your API organization; under zero data retention, set `ANTHROPIC_MODEL=claude-opus-5-5`.
3. **Vercel:** import this repo. Framework preset: Other (settings come from `vercel.json`). Add these environment variables, then add your domain:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |
| `ANTHROPIC_API_KEY` | Your API key |
| `APP_STORE_URL` | App Store link, once the app has one (shows on pool link pages) |
| `PLAY_STORE_URL` | Google Play link, once it has one |
| `ANTHROPIC_MODEL` | Optional |

4. Check: `https://<domain>/api/v1/pools/TEST` answers "This pool does not exist." and `https://<domain>/privacy` loads.

## 2. Build and submit the app

1. Set `EXPO_PUBLIC_SITE_URL` in `eas.json` to the backend domain. Run `npx eas-cli@latest init` once to link the app to your Expo account.
2. Bundle ID and Android package are `ai.appveda.doubters` (change in `app.json` if you prefer another).
3. iOS: `npx eas-cli@latest build -p ios --profile production`, then `npx eas-cli@latest submit -p ios --latest`.
4. Android: `npx eas-cli@latest build -p android --profile production`, then `npx eas-cli@latest submit -p android --latest`. New personal Play accounts need a 14-day closed test with 12 testers before production.
5. App Store Connect: privacy policy URL `https://<domain>/privacy`, support URL `https://<domain>/support`. Data collected: name and other user content (resolutions, picks), not linked to identity, not used for tracking.
6. Once the store links exist, add them to Vercel as `APP_STORE_URL` and `PLAY_STORE_URL`.

## Store listing text

- **Name:** Doubters: Resolution Tracker
- **Subtitle:** Friends guess when you'll quit
- **Keywords:** new year,resolution,2027,goals,habit,streak,accountability,friends,challenge,motivation,tracker,quit
- **Promo text:** Your friends think you'll quit by February. Prove them wrong.
- **Description:** Post your New Year resolution and AI predicts the exact day you'll quit. Send your pool code to friends and they pick their own date in the app. Check in every day to keep your streak and watch yourself outlast your doubters one by one. Just for fun: no money, no bets, only bragging rights.

## Not in v1

Universal links (pool links opening the app directly; needs your Apple Team ID and domain), deferred deep links after install, home screen widget, accounts and sign-in, a paywall, group pools, push notifications to friends who picked.
