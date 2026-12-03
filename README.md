# Inventory and Purchasing

Local prototype using fictional sample data only. Do not use it with real purchasing, customer, license, or accounting records.

Local-only prototype, with the short app slug `inventory`. There are no real customer records, license-key values, email, accounting connections, or external writes. Do not expose the app to a network or enter real data.

## Run

Use Node.js 22 or newer. No package install is required. From this directory run `npm test`, then `npm start`, and open `http://127.0.0.1:3000`. Optional `PORT` overrides the port. The process binds to loopback only, and all edits reset on restart.

## Walkthrough

- **Hardware:** 11 category tabs use a sample spreadsheet-style layout. Search by record, grid columns, customer or agreement reference. Filter by status or office stock. Click a column header to sort and open an editable row using Edit. Sample status requirements are checked before saving. A sample cost-derived markup is calculated, while stored price is separate.
- **Direct fulfillment:** DEMO-002 links a sample ticket, agreement and invoice. It does not appear in office stock. The editor rejects assigning an office-stock status to a direct shipment.
- **Subscriptions:** The separate subscription grid keeps grid columns, including separate invoice labels. License-key storage and entry are disabled. Agreement, committed quantity, consumed quantity and billed quantity live in the detail form; DEMO-013 has 12 consumed versus 10 billed.
- **Reconciliation:** Compare agreement usage with billed quantities and track whether an invoice reference was reviewed. The app never issues or posts invoices.
- **Start here:** Includes synthetic acceptance examples and the sample lifecycle rules.

`fixtures.json` exports all 13 synthetic prototype records; `schema.json` contains the sample grid labels and spreadsheet column positions. The server embeds the same fixture/model and does not read a real workbook. An in-memory local prototype is not a hosted app. Azure PostgreSQL persistence, authentication/authorization, data-import review, accounting integrations, and production deployment are separate work.
