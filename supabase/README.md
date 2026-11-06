# MarketCompare Supabase operation

## What is connected

The existing Next.js app serves its authenticated gateway at `/backend`. It verifies
Supabase access tokens and reads role and workspace membership from the database,
not browser state or user-editable signup metadata. The database stores profiles,
products, vendors, reviews, orders, notifications, support messages and configuration.
RLS is enabled and browser `anon`/`authenticated` table access is denied; only the
server gateway can access these tables. Service-role and database keys stay server-only.

Every write is validated on the server and committed before success is returned.
Checkout uses canonical database prices, aggregates duplicate cart lines, reserves
stock transactionally, and deduplicates retries using customer ID and checkout key.
Cancellation restores stock only before vendor dispatch. Checkpoints cannot be skipped.
Orders and notifications are filtered by verified identity; pickup staff cannot read
customer pickup codes from the API.

Auth sessions are tab-local to support demonstrating multiple roles in separate tabs.
Sessions refresh automatically. Data refreshes on focus and every 15 seconds across
devices. Cart/wishlist selections still use tab-local browser storage; they are not
cross-device saved carts/wishlists. Older browser-only records are not automatically
uploaded or deleted.

## Demo and live records

- Six public demo users operate only in `demo`. Their exact credentials remain on
  the sign-in pages; customer/vendor passwords are now checked by Supabase, not
  accepted merely because they have eight characters.
- New customer/vendor registrations belong to `live`; signup cannot grant staff roles.
- Demo catalog/orders are seeded only in `demo`. Live starts empty to avoid selling
  sample inventory as though a real vendor owned it.
- Visitors see demo products until a live vendor adds inventory; then public browsing
  shows live inventory. Signed-in demo users still see only the demo workspace.
- Public demo administration cannot view, moderate, or fulfill live orders.
- Payments remain **simulated in both workspaces**. No money is collected or refunded.
  Contact messages are saved to an inbox, not emailed.
- Anonymous visitor contact messages always go to the private live inbox, even
  while sample inventory is displayed. Only signed-in demo users send to the
  public demo inbox.
- Public demo data is shared and editable by anyone using the demo logins. Never put
  personal information into demo profiles, messages, or shipments.

## Initial setup and safe repeats

From this artifact's directory:

```sh
../../scripts/node_modules/.bin/tsx supabase/setup.ts
```

Requires the four Supabase secrets configured in Replit Secrets. The schema migration
is additive. Repeating setup does not reset existing catalogs, orders, or demo users.
It does not run automatically on every server startup.

## Private staff accounts

The owner must choose a private email, create and verify a normal live account,
and explicitly authorize promotion. From this artifact directory:

```sh
../../scripts/node_modules/.bin/tsx supabase/provision-staff.ts EMAIL admin --confirm
```

`warehouse` and `pickup` are also accepted. This privileged utility must only be run
by the workspace owner/authorized operator, never exposed as a public API or an
unprotected website button. It uses the person's existing Supabase password.

## Email delivery setup before launch

In Supabase Dashboard:

1. **Authentication → URL Configuration**: set the actual published Site URL, and
   allow the development and published `/verify-email` and `/reset-password` redirect
   URLs. Publishing does not automatically configure these external Supabase settings.
2. **Authentication → Email / SMTP settings**: configure a verified sender and custom
   SMTP for delivery to real users. Supabase's default email provider may restrict
   recipients and apply very low rate limits.
3. Keep email verification enabled. Test signup, verification, recovery and sign-in
   using an email address the owner controls. The UI does not claim delivery when
   Supabase rejects the request.
4. Optional email templates using `token_hash` should route to `/verify-email` with
   `type=signup` or `type=recovery`. Standard implicit-flow links are also accepted;
   tokens are removed from the URL immediately after being saved to session storage.

## Verification

```sh
../../scripts/node_modules/.bin/tsx supabase/verify.ts
```

The script uses public demo credentials, disposable confirmed test accounts, and
temporary test products. It tests identity, ownership, isolation, inventory,
idempotency, all checkpoints, reviews/replies, moderation, inbox and profile
persistence. It does not send emails or charge money. It cleans up only its own
generated test records.

## Remaining production work

This is a database-backed prototype, **not a real-money production checkout**.
Before public launch: configure and verify email delivery/redirects, provision
private live staff accounts, choose a real payment provider if needed, replace
sample analytics graphs, review security/retention/backups and load-test inventory
contention. Current per-workspace transaction locks favor correctness for the demo;
larger catalogs should use granular inventory locks rather than serializing writes
for a whole workspace.
