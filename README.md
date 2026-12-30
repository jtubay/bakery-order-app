# Jonny's Bakery Orders

Next.js application for managing bakery orders. The current implementation is a prototype using browser-local storage; do not enter real customer information.

## Development

Use Node.js 22 (latest patch) and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000.

## Quality checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Unit tests use the Node.js test runner and TypeScript type stripping. Tests currently cover existing order utility functions, not the browser UI. No additional test dependencies are required.

GitHub Actions runs these checks on pull requests targeting main and pushes to main. Repository administrators should require the **Quality checks** status check and pull requests before merging to main. The workflow alone does not enforce branch protection.

Create a feature branch for changes and open a pull request. Do not merge until checks and human review are complete.

## Shared orders pilot

For a protected preview deployment, set `NEXT_PUBLIC_ORDERS_STORAGE=supabase`,
`SUPABASE_URL` to the project's API URL, and `SUPABASE_SECRET_KEY` to a
server-only Supabase secret key. Configure the variables for **Preview** and
redeploy. Use dummy orders. Keep preview deployment access restricted to authorized testers. Apply the
staff migrations and order-access migration before testing sign-in.

The pilot expects the Supabase `public.orders` table, including the generated
`payment_status` column, and read/write grants for `service_role`. Existing
browser-only orders are not imported. Without the storage flag, the app uses
browser storage. In shared mode, reopen the orders screen or refresh it to pick
up changes from another device.

Apply [the design photo migration](supabase/migrations/20261207000000_add_order_design_photo.sql)
in the pilot project's Supabase SQL editor before testing shared photo uploads.
The app compresses one optional JPEG reference per order and stores it with
the order, so replacing or deleting the order also removes the previous photo.

## Employee time tracking and cake-order access

See [employee time tracking setup and payroll assumptions](docs/employee-time-tracking.md)
for the separate Supabase migration, manager account provisioning, Vercel
feature flag, preview acceptance tests and payroll export limitations.
Cake order access uses the existing employee code/PIN or manager code/password.
The new order-access migration must be applied before deploying this branch.
