-- Inventory prototype schema v1.
-- Run the whole file in pgAdmin connected to database inventory.
-- Column-letter fields and quantity strings preserve the current prototype format.
BEGIN;

DO $$
BEGIN
    IF current_database() <> 'inventory' THEN
        RAISE EXCEPTION 'Connect to the inventory database before running this script';
    END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS inventory;

CREATE TABLE IF NOT EXISTS inventory.categories (
    name text PRIMARY KEY,
    columns jsonb NOT NULL CHECK (jsonb_typeof(columns) = 'array')
);

CREATE TABLE IF NOT EXISTS inventory.records (
    id text PRIMARY KEY,
    category text NOT NULL REFERENCES inventory.categories(name),
    fields jsonb NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(fields) = 'object'),
    status text NOT NULL DEFAULT '',
    routing text NOT NULL DEFAULT '',
    ticket text NOT NULL DEFAULT '',
    agreement text NOT NULL DEFAULT '',
    customer_ref text NOT NULL DEFAULT '',
    customer_note text NOT NULL DEFAULT '',
    billing_checked boolean NOT NULL DEFAULT false,
    committed text NOT NULL DEFAULT '',
    consumed text NOT NULL DEFAULT '',
    billed text NOT NULL DEFAULT '',
    CHECK (category <> 'Subscriptions' OR NOT (fields ? 'F'))
);

-- Application mapping from existing JSON:
-- customerRef -> customer_ref; customerNote -> customer_note;
-- billingChecked -> billing_checked. Other property names match.
-- Subscription field F is disabled in the current prototype.

INSERT INTO inventory.categories (name, columns)
VALUES ('Desktops & Laptops', '[{"id":"A","label":"Status"},{"id":"B","label":"Invoice"},{"id":"C","label":"Bill to"},{"id":"D","label":"Sales invoice note"},{"id":"F","label":"Ordered on"},{"id":"G","label":"Purchase reference"},{"id":"H","label":"Supplier order"},{"id":"I","label":"Tracking"},{"id":"J","label":"Received on"},{"id":"K","label":"Serial"},{"id":"L","label":"Brand"},{"id":"M","label":"Model"},{"id":"N","label":"Form factor"},{"id":"O","label":"Screen"},{"id":"P","label":"CPU"},{"id":"Q","label":"RAM"},{"id":"R","label":"HDD"},{"id":"S","label":"Price"},{"id":"T","label":"Cost"},{"id":"U","label":"Estimated sell price"},{"id":"V","label":"Additional description"},{"id":"W","label":"Reserved"},{"id":"X","label":"Quote"},{"id":"Y","label":"Internal note"},{"id":"Z","label":"Deployed on"},{"id":"AA","label":"Additional tracking"},{"id":"AB","label":"Team Member"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Backup Batteries', '[{"id":"A","label":"Status"},{"id":"B","label":"Ordered on"},{"id":"C","label":"Purchase reference"},{"id":"D","label":"Supplier order"},{"id":"E","label":"Order note"},{"id":"F","label":"Received on"},{"id":"G","label":"Serial"},{"id":"H","label":"Model"},{"id":"I","label":"Size"},{"id":"J","label":"Price"},{"id":"K","label":"Reserved"},{"id":"L","label":"Bill to"},{"id":"M","label":"Invoice"},{"id":"N","label":"Sales note"},{"id":"O","label":"Internal note"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Monitors', '[{"id":"A","label":"Bill to"},{"id":"B","label":"Invoice"},{"id":"C","label":"Status"},{"id":"D","label":"Ordered on"},{"id":"E","label":"Purchase reference"},{"id":"F","label":"Supplier order"},{"id":"G","label":"Order note"},{"id":"H","label":"Received on"},{"id":"I","label":"Service Tag"},{"id":"J","label":"Model"},{"id":"K","label":"Size"},{"id":"L","label":"Price"},{"id":"M","label":"Reserved"},{"id":"N","label":"Sales note"},{"id":"O","label":"Internal note"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Docks', '[{"id":"A","label":"Invoice"},{"id":"B","label":"Bill to"},{"id":"C","label":"Status"},{"id":"D","label":"Ordered on"},{"id":"E","label":"Purchase reference"},{"id":"F","label":"Supplier order"},{"id":"G","label":"Tracking reference"},{"id":"H","label":"Received on"},{"id":"I","label":"Deployed on"},{"id":"J","label":"Serial"},{"id":"K","label":"Model"},{"id":"L","label":"Form factor"},{"id":"M","label":"Price"},{"id":"N","label":"Reserved"},{"id":"O","label":"Internal note"},{"id":"P","label":"Quote"},{"id":"Q","label":"Sales note"},{"id":"R","label":"Additional tracking"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Switches', '[{"id":"A","label":"Status"},{"id":"B","label":"Bill to"},{"id":"C","label":"Invoice"},{"id":"D","label":"Ordered on"},{"id":"E","label":"Purchase reference"},{"id":"F","label":"Supplier order"},{"id":"G","label":"Received on"},{"id":"H","label":"Deployed on"},{"id":"I","label":"Brand"},{"id":"J","label":"Serial"},{"id":"K","label":"Model"},{"id":"L","label":"Form factor"},{"id":"M","label":"Price"},{"id":"N","label":"Reserved"},{"id":"O","label":"Internal note"},{"id":"P","label":"Sales note"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Access Points', '[{"id":"A","label":"Status"},{"id":"B","label":"Ordered on"},{"id":"C","label":"Purchase reference"},{"id":"D","label":"Supplier order"},{"id":"E","label":"Received on"},{"id":"F","label":"Deployed on"},{"id":"G","label":"Brand"},{"id":"H","label":"Serial"},{"id":"I","label":"Model"},{"id":"J","label":"Form factor"},{"id":"K","label":"Price"},{"id":"L","label":"Reserved"},{"id":"M","label":"Internal note"},{"id":"N","label":"Bill to"},{"id":"O","label":"Invoice"},{"id":"P","label":"Invoice note"},{"id":"Q","label":"MAC"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Network Devices', '[{"id":"A","label":"Status"},{"id":"B","label":"Bill to"},{"id":"C","label":"Invoice"},{"id":"D","label":"Device type"},{"id":"E","label":"Ordered on"},{"id":"F","label":"Tracking"},{"id":"G","label":"Purchase reference"},{"id":"H","label":"Supplier order"},{"id":"I","label":"Received on"},{"id":"J","label":"Deployed on"},{"id":"K","label":"Brand"},{"id":"L","label":"Model"},{"id":"M","label":"Serial"},{"id":"N","label":"Form factor"},{"id":"O","label":"Price"},{"id":"P","label":"Reserved"},{"id":"Q","label":"Internal note"},{"id":"R","label":"Sales note"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Phones', '[{"id":"A","label":"Status"},{"id":"B","label":"Invoice #"},{"id":"C","label":"Bill to"},{"id":"D","label":"Sales note"},{"id":"E","label":"Ordered on"},{"id":"F","label":"Supplier order"},{"id":"G","label":"Received on"},{"id":"H","label":"Deployed on"},{"id":"I","label":"Brand"},{"id":"J","label":"Serial"},{"id":"K","label":"MAC"},{"id":"L","label":"Model"},{"id":"M","label":"Form factor"},{"id":"N","label":"Description"},{"id":"O","label":"Price"},{"id":"P","label":"Reserved"},{"id":"Q","label":"Internal note"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Servers', '[{"id":"A","label":"Status"},{"id":"B","label":"Invoice"},{"id":"C","label":"Bill to"},{"id":"D","label":"Sales note"},{"id":"E","label":"Ordered on"},{"id":"F","label":"Purchase reference"},{"id":"G","label":"Supplier order"},{"id":"H","label":"Received on"},{"id":"I","label":"Serial"},{"id":"J","label":"Model"},{"id":"K","label":"Form factor"},{"id":"L","label":"CPU"},{"id":"M","label":"RAM"},{"id":"N","label":"HDD"},{"id":"O","label":"Price"},{"id":"P","label":"Reserved"},{"id":"Q","label":"Internal note"},{"id":"R","label":"Vendor"},{"id":"S","label":"Channel"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Meeting Rooms', '[{"id":"A","label":"Status"},{"id":"B","label":"Ordered on"},{"id":"C","label":"Purchase reference"},{"id":"D","label":"Supplier order"},{"id":"E","label":"Received on"},{"id":"F","label":"Deployed on"},{"id":"G","label":"Serial"},{"id":"H","label":"Ethernet MAC"},{"id":"I","label":"Wi-Fi MAC"},{"id":"J","label":"Model"},{"id":"K","label":"Form factor"},{"id":"L","label":"Price"},{"id":"M","label":"Reserved"},{"id":"N","label":"Internal note"},{"id":"O","label":"Bill to"},{"id":"P","label":"Invoice"},{"id":"Q","label":"Sales note"},{"id":"R","label":"Invoice Number"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('GPU', '[{"id":"A","label":"Status"},{"id":"B","label":"Ordered on"},{"id":"C","label":"Purchase reference"},{"id":"D","label":"Supplier order"},{"id":"E","label":"Received on"},{"id":"F","label":"Serial"},{"id":"G","label":"Model"},{"id":"H","label":"Type"},{"id":"I","label":"Reserved"},{"id":"J","label":"Bill to"},{"id":"K","label":"Invoice"},{"id":"L","label":"Sales note"},{"id":"M","label":"Internal note"},{"id":"N","label":"Vendor"},{"id":"O","label":"Tracking"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO inventory.categories (name, columns)
VALUES ('Subscriptions', '[{"id":"A","label":"Status"},{"id":"B","label":"Company"},{"id":"C","label":"Renewal Date"},{"id":"D","label":"Year"},{"id":"E","label":"License Type"},{"id":"F","label":"License secret (not collected)"},{"id":"G","label":"Date Purchased"},{"id":"H","label":"Cost"},{"id":"I","label":"Invoice"},{"id":"J","label":"Invoice Date"},{"id":"K","label":"Price"},{"id":"L","label":"Tax"},{"id":"M","label":"Total Invoice"},{"id":"N","label":"Autotask Invoice"}]'::jsonb)
ON CONFLICT (name) DO NOTHING;

COMMIT;

SELECT name AS category, jsonb_array_length(columns) AS column_count
FROM inventory.categories
ORDER BY name;

SELECT count(*) AS inventory_record_count FROM inventory.records;

