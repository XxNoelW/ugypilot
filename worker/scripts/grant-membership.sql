-- Grant ÜgyPilot membership. The app has no purchase flow and no UI that can do this.
-- The person must already have signed in once, so a users row exists.
--
-- 1. Edit the email and period_end below.
-- 2. From the worker/ directory:
--      npx wrangler d1 execute ugypilot --remote --file=scripts/grant-membership.sql
--
-- status: active | cancelled | expired
-- period_end: ISO-8601. active + a future period_end = full access.
--             cancelled + a future period_end = full access with a cancelled banner.
--             a past period_end, or status expired = read-only (view, export, delete).

INSERT INTO entitlements (user_id, plan, status, period_end, updated_at)
SELECT id, 'max', 'active', '2027-12-31T23:59:59.000Z', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM users
WHERE email = 'CHANGE_ME@example.com'
ON CONFLICT(user_id) DO UPDATE SET
  plan = 'max',
  status = 'active',
  period_end = excluded.period_end,
  updated_at = excluded.updated_at;
