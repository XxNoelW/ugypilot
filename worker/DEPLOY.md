# Deploy ÜgyPilot

The site is static and is served from GitHub Pages at `https://xxnoelw.github.io/ugypilot/`.
The API is this Worker. Deploy it from the `worker/` directory:

```bash
npx wrangler deploy
```

`database_id` in `wrangler.jsonc` is the placeholder `00000000-0000-0000-0000-000000000000`. Replace it before the first deploy. `npx wrangler deploy` will fail until that id is a real D1 database.

Local tests use Miniflare and do not need a Cloudflare login. `remote` is `false` on the D1 and AI bindings so `wrangler dev` stays on your machine.

## 1. Resources to create

| Resource | Name | Binding |
|---|---|---|
| Worker | `ugypilot` | — |
| D1 | `ugypilot` | `DB` |
| R2 bucket (optional) | `ugypilot-files` | `FILES` |
| Workers AI | (account AI) | `AI` |
| Cron | `0 5 * * *` (05:00 UTC) | scheduled handler |

```bash
npx wrangler d1 create ugypilot
```

Copy the printed D1 UUID into `database_id` in `wrangler.jsonc` if it is still the placeholder.

R2 is optional. This account does not have R2, so `wrangler.jsonc` has no `r2_buckets` block and `FILES` is unset. Uploads are then stored in D1 table `document_chunks` (48 KB raw chunks, 1.5 MB cap per file). When R2 is enabled later, add the binding and new uploads go to the bucket:

```jsonc
"r2_buckets": [{ "binding": "FILES", "bucket_name": "ugypilot-files", "remote": false }]
```

```bash
npx wrangler r2 bucket create ugypilot-files
```

Workers AI is enabled by the `ai` binding. The default models (change them in `wrangler.jsonc` `vars` if you prefer others) are:

- `AI_TEXT_MODEL` = `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (strong reading and drafts)
- `AI_TEXT_MODEL_FAST` = `@cf/meta/llama-3.1-8b-instruct-fast` (second reading, and the only model after the fair-use line)
- `AI_VISION_MODEL` = `@cf/meta/llama-3.2-11b-vision-instruct` (photos)

Text letters are read by both models. Dates and amounts are then recomputed in code. A date the model invents is discarded.

## 2. Migration

```bash
npx wrangler d1 migrations apply ugypilot --remote
```

That applies every file in `migrations/`, including `0002_document_chunks.sql` (required for uploads while R2 is off). For a local database: `npx wrangler d1 migrations apply ugypilot --local`.

## 3. Secrets and variables

Set secrets (they are not in the repo):

```bash
npx wrangler secret put IP_HASH_SALT
npx wrangler secret put TURNSTILE_SECRET
```

`TURNSTILE_SECRET` is optional. When it is unset, the free demo does not ask for a Turnstile token. When it is set, demo requests without a valid token are rejected. Put the matching public site key in vars (it is not a secret):

```bash
npx wrangler secret put TURNSTILE_SITE_KEY
```

or add `"TURNSTILE_SITE_KEY": "..."` under `vars`. The demo page reads it from `GET /api/health`.

Leave `DEV` at `"0"`. `DEV=1` puts the 6-digit sign-in code in the JSON response (`dev_code`). That is for local tests only.

`MOCK_AI` and `MOCK_EMAIL` must stay `"0"` in production.

### Test mode (on for now)

`TEST_MODE` is `"1"` in `wrangler.jsonc`. While it is `"1"`, `POST /api/auth/guest` creates a new user `guest-<id>@test.local` with an active membership and returns the same bearer session the email sign-in uses. Each call is a separate account. The site's `config.js` has `testMode: true`, so the pages call that endpoint instead of showing sign-in. Fair-use caps still apply per account. Guest creation is limited to 30 an hour per IP.

To turn it off later: set `TEST_MODE` to `"0"`, set `testMode` to `false` in `config.js`, and deploy both. The guest route then returns 404. No new secret and no new migration.

### Email (required for real sign-in)

Sign-in sends a magic link and a 6-digit code. If no provider is configured, `POST /api/auth/start` returns **503** `email_unavailable` and the code is not included. The sign-in page says mail is not available yet.

Pick one:

**Cloudflare Email Sending.** Add this to `wrangler.jsonc` after Email Sending is enabled on the account and the sender is verified, then deploy again:

```jsonc
"send_email": [{ "name": "EMAIL", "remote": false }]
```

Set `EMAIL_FROM` in `vars` to that verified sender (the default `noreply@ugypilot.app` will not work until the domain is verified).

**Generic HTTP provider.** 

```bash
npx wrangler secret put EMAIL_HTTP_URL
npx wrangler secret put EMAIL_HTTP_TOKEN
```

The Worker POSTs JSON `{ from, to, subject, text }` with `Authorization: Bearer <EMAIL_HTTP_TOKEN>`.

The code is in the email body. It is not written to `mail_log` (that table stores only the recipient and subject).

### Fair-use counters

These are drafts pending legal review. The Me page says so. Defaults:

| Counter | Fair-use (then only the fast model) | Hard cap (then 429) |
|---|---|---|
| analyses | 150 / month | 300 |
| questions | 600 / month | 1200 |
| drafts | 150 / month | 300 |

Override with `USAGE_CAP_*` and `USAGE_HARD_*` vars. Storage shown on Me uses a 5 GB draft figure.

## 4. Grant membership

Nothing in the ÜgyPilot UI, and no API route, inserts into `entitlements`. After the person has signed in once:

1. Edit the email and `period_end` in `scripts/grant-membership.sql`.
2. Run:

```bash
npx wrangler d1 execute ugypilot --remote --file=scripts/grant-membership.sql
```

To revoke or expire, run an update yourself:

```sql
UPDATE entitlements
SET status = 'expired', period_end = '2020-01-01T00:00:00.000Z', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE user_id = (SELECT id FROM users WHERE email = 'person@example.com');
```

How the API reads a row:

| status | period_end | access |
|---|---|---|
| no row, or `none` | — | signed-in visitor sees `locked` |
| `active` | future, or empty | full app |
| `active` | past | read-only |
| `cancelled` | future | full app, plus the cancelled banner |
| `cancelled` or `expired` | past, or status `expired` | read-only: list, view, export, delete. No add, analyse, ask, or draft |

## 5. Frontend

`config.js` at the repo root holds:

- `UGYPILOT_CONFIG.price.mode`: `standard` shows `$30`. `founding` shows `$19.99`, strikes through `$30`, and shows the Alapító ár badge when `founding.badge` is true. There is no `?price=` override.
- `UGYPILOT_API`: `https://ugypilot.knoel99-morcik.workers.dev`

CORS allows only `https://xxnoelw.github.io`.

GitHub Pages: enable Pages on `main`, folder `/` (root). The site uses relative URLs, so it loads under `/ugypilot/`.

## 6. What this deploy does not include

- No Stripe, checkout, billing portal, or card trial.
- No inbound email forwarding. The Add page says forwarding is not switched on.
- No Web Push. Reminder rows for email are sent by the cron when email is configured. Push switches are stored only.
- No shared EDUW cookie. The API and the GitHub Pages host are different sites; the browser keeps a bearer token in `localStorage`.
- The privacy provider table and the fair-use numbers are drafts for legal review.
- Passkeys work when the browser can return an SPKI public key (`getPublicKey()`). Email remains the primary sign-in.
