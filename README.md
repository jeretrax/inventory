# Inventory and Purchasing

A compact inventory and subscription editor with optional PostgreSQL persistence.
Run with Node.js 22+: `npm ci`, `npm test`, and `npm start`. The default is a local,
synthetic demonstration. Real records and credentials must stay outside this public
repository.

## Grid controls

Use **Fields** to show or hide columns, drag headings to reorder them, and drag
heading edges to resize. Clicking a heading sorts. Column preferences are saved
per category in the browser, without inventory data. Reset layout restores the
default view. Keyboard alternatives are available through the field chooser and
resize handles.

Click **Edit** to edit a row in place. Save commits changed cells; Cancel or Escape
restores the row. Tab moves through visible inputs, and Ctrl+Enter saves. Full
details opens the separate editor for other fields. Validation failures retain the
draft; stale updates require reopening the record. Partial saves preserve hidden
and unchanged fields and the invoice-review state.

## Storage and access

`INVENTORY_STORAGE=postgres` enables PostgreSQL. Configure standard `PGHOST`,
`PGDATABASE`, and `PGUSER` settings with a private secret or managed identity.
TLS certificate verification is enabled by default. The schema template is in
`db/001-inventory-schema.sql`. Provision application table permissions separately.

For hosting, set an exact HTTPS `APP_ORIGIN`. Configure either a private
`INVENTORY_ACCESS_TOKEN` or platform-backed Entra authentication with
`INVENTORY_AUTH_MODE=entra`, `INVENTORY_TENANT_ID`, and
`INVENTORY_ADMIN_OBJECT_IDS`. Entra mode requires Azure Container Apps platform
authentication. Never expose the app without the appropriate authentication layer.
Cross-origin writes are rejected. TCP probes can be used for container health.
Runtime and deployment values belong in private infrastructure configuration.

## Optional customer directory

Bill to remains a normal text field by default. The customer dropdown is optional
and deferred. Enable it with `INVENTORY_BILL_TO_DIRECTORY=true` only after its
connection is configured. The optional directory uses existing Autotask customers. Configure `AUTOTASK_USERNAME`,
`AUTOTASK_SECRET`, and `AUTOTASK_INTEGRATION_CODE` using a private secret store
and a read-only API account. The adapter discovers the API zone, reads company
type metadata, and caches active customer names and IDs for five minutes. Set
`AUTOTASK_INTERNAL_COMPANY_ID` and/or `AUTOTASK_INTERNAL_COMPANY_NAME` privately
to identify and label the internal account from an actual source record. The
adapter does not fabricate customer records. Search filters the dropdown; new
assignments require a validated source ID, retained as `_autotaskBillToId` in the
record's JSON fields.

Without a working directory connection, Bill to is read-only and preserves the
current value. Other row fields remain editable. Test the actual integration
before claiming live customer synchronization; mocked API tests cover adapter
behavior only. Credentials never reach the browser.

## Validation

`npm test` covers HTTP workflows, PostgreSQL persistence and stale saves, access
controls, partial row saves, constrained customer choices, and mocked directory
reads. Browser verification is also required for interactive grid controls.
