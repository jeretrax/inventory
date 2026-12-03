-- Run as a PostgreSQL Entra administrator after the Inventory managed identity
-- is created. Replace the principal object ID with its verified Azure value.
-- First connect to the postgres database.
SELECT * FROM pgaadauth_list_principals(false)
WHERE rolname = 'inventory_runtime';

-- Only create the mapping if absent and after verifying any existing mapping.
-- SELECT * FROM pgaadauth_create_principal_with_oid(
--   'inventory_runtime', '<INVENTORY_PRINCIPAL_OBJECT_ID>', 'service', false, false
-- );

-- Then connect to inventory and grant only the runtime operations used by the app.
GRANT CONNECT ON DATABASE inventory TO inventory_runtime;
GRANT USAGE ON SCHEMA inventory TO inventory_runtime;
GRANT SELECT, INSERT, UPDATE ON inventory.records TO inventory_runtime;

-- Check inherited database access before switching traffic.
SELECT datname, has_database_privilege('inventory_runtime', datname, 'CONNECT') AS can_connect
FROM pg_database
WHERE datname IN ('inventory', 'accounting', 'waywo');
