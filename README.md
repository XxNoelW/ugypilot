# ÜgyPilot

ÜgyPilot helps with everyday paperwork: letters, bills, contracts and deadlines. The interface is Hungarian first, with an English toggle. It is part of Kiss Noel's EDUW collection.

The site is a static PWA at the repository root, meant for GitHub Pages at `https://xxnoelw.github.io/ugypilot/`. The API is a Cloudflare Worker in `worker/`.

There is no purchase flow. The price is information only and lives in `config.js` (`standard` is $30, `founding` is $19.99 with $30 struck through and an Alapító ár badge). Membership is an `entitlements` row in D1. The UI cannot grant it. See `worker/DEPLOY.md` for the operator command that does.

## Pages

Open `index.html` for the landing page, or `design-index.html` for every screen. App pages (Today, Cases, Vault, Ask, Me) call the API and start empty until a member adds a letter. Sample names in the design markup are not account data; those screens stay hidden until you are signed in.

## Local checks

```bash
npm test --prefix worker
npx playwright test
```

Deploy steps, secrets, Turnstile, email, and the grant-membership SQL are in [`worker/DEPLOY.md`](worker/DEPLOY.md).
