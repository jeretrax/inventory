# Inventory and Purchasing

Inventory grids, subscription records, and billing-reference review. The grid column
mapping comes from `schema.json`. The confirmed source workbook is
`TC - Living Inventory.xlsx` in the private SharePoint Accounting / Inventory folder.

## Run

Use Node.js 22 or newer. Run `npm ci`, `npm test`, and `npm start`.
The default mode is the local synthetic demonstration at http://127.0.0.1:3000.

For the imported PostgreSQL records, set these environment variables before starting:

- `INVENTORY_STORAGE=postgres`
- `PGHOST` to the existing PostgreSQL server hostname
- `PGDATABASE=inventory`
- `PGUSER` to the authorized database login or managed identity role
- `PGPASSWORD` through the hosting secret store, or `PGAUTH=managed-identity`
- `AZURE_CLIENT_ID` only for a selected user-assigned managed identity
- `PGSSLROOTCERT` optionally points to a trusted CA PEM file

TLS certificate verification is enabled. `PGSSLMODE=disable` is available for a
local test database. The login needs SELECT, INSERT, and UPDATE on
`inventory.records`. Provision the managed identity as a database role separately.

The installed schema is in `db/001-inventory-schema.sql`. The app verifies that
the records table can be read at startup. The real workbook import SQL and the
workbook stay in private SharePoint. Imported partial records retain their
values, source references, and unresolved fulfillment routes. Changing a
lifecycle status or route validates the full record. Unrelated edits can retain
existing validation gaps, while changed date and money fields are validated.

The server reads records for each request and writes parameterized INSERT/UPDATE
statements. Each edit carries PostgreSQL's row version. A competing update causes
HTTP 409 and requires reloading. Edits survive restart. Source import provenance
remains in `inventory.import_sources`.

The workbook's 3CX Licenses worksheet appears as Subscriptions. License-key
values were omitted from the import and the prototype continues to disable that
field. Usage quantities have separate detail fields. Stored price remains
separate from the existing cost-derived estimate.

## Hosted configuration

A Dockerfile is included. Set `APP_ORIGIN` to the exact external HTTPS origin.
This enables listening on 0.0.0.0, requires PostgreSQL mode, and requires
`INVENTORY_ACCESS_TOKEN` of at least 24 characters from the hosting secret store.
The browser prompts for username `inventory` and that token as the password.
Keep the service behind the existing private network and HTTPS termination.
This shared credential is interim app access, with no per-user audit attribution.

The app does not trust arbitrary Host headers and rejects cross-origin writes.
The `/health` route checks PostgreSQL and uses the same access requirement.
Configure a TCP container probe when an unauthenticated health probe is required.
SIGTERM/SIGINT close the server and pool. Azure resource creation, identity grants,
network connectivity, and the deployment target must be configured in the hosting
environment. There is no automated deployment workflow in this repository.

## Verification

`npm test` runs the original HTTP workflow checks and PostgreSQL-backed tests using
PGlite. They cover schema loading, persisted edits after database and server
restart, preservation of imported notes, date rendering, stale-write conflicts,
and hosted access checks. Live Azure connectivity needs verification on deployment.

`fixtures.json` contains only fictional demonstration records. No real workbook
records, license keys, or database credentials belong in this repository.
