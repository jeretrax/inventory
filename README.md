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

## WAYWO deployment pattern

Inventory is being provisioned in the existing WAYWO Container Apps environment
and registry. `ops/bootstrap-azure.sh` creates an app with ingress disabled and
an unprivileged system identity for subsequent runtime setup.

The production workflow follows Accounting's GitHub OIDC / ACR build / Container
App update pattern. Its production environment variables are
`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`,
`AZURE_ACR_NAME`, `AZURE_ACR_LOGIN_SERVER`, `AZURE_RESOURCE_GROUP`, and
`AZURE_CONTAINER_APP_NAME`. A dedicated deployment identity and repository
federation must be configured before the workflow can run.

For Entra sign-in, configure Container Apps authentication to require the
dedicated single-tenant Inventory registration, then set
`INVENTORY_AUTH_MODE=entra`, `INVENTORY_TENANT_ID`, and
`INVENTORY_ADMIN_OBJECT_IDS`. The app validates the tenant and administrator
claims supplied by Container Apps authentication. This mode requires the
Container Apps platform and platform authentication, which strips external
identity headers. Keep ingress disabled until both platform authentication and
the allowlist are configured. It replaces the interim Basic access mode for
this Azure deployment. The database identity remains separate from the sign-in
registration and deployment identity.

The runtime grants template documents the intended database permissions.
Verify existing PUBLIC/inherited cross-database grants before enabling traffic.

### Grid display preferences

Hardware, subscriptions, and reconciliation use a compact grid. Use **Fields** to
show or hide columns, drag column headings to reorder them, and drag a heading's
right edge to resize it. Clicking a heading still sorts the records. The Record
column stays first and visible. The field chooser also offers left/right buttons;
Alt+Left/Right on a heading moves it, and Left/Right on a resize handle adjusts its
width. **Reset layout** restores the original column order, visibility, and widths.
Layouts are saved per category in the current browser, including across sorting
and filtering. Only column preferences are stored locally, not inventory records.
