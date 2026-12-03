-- =====================================================================
-- PPM Group 1 - Release Production Order app
-- STEP 1: Add the columns the MVP needs + test data
--
-- Run ONCE in Supabase: SQL Editor > New snippet > paste ALL of this > Run
-- (If asked about RLS, choose "Run without RLS".)
--
-- Columns added to the Consolidated ERD (approved change):
--   item.quantity_on_hand                    usable stock of each item
--   item.quantity_reserved                   stock already promised to released orders
--   production_order.released_at             when the order was actually released
--   production_order.released_by_employee_id who released it (FK to employee)
-- production_order.release_date keeps its meaning as the PLANNED release date.
-- =====================================================================

BEGIN;

-- ---------- New columns ----------
ALTER TABLE ppm.item
    ADD COLUMN quantity_on_hand  INTEGER NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
    ADD COLUMN quantity_reserved INTEGER NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
    ADD CONSTRAINT item_reserved_not_more_than_on_hand CHECK (quantity_reserved <= quantity_on_hand);

ALTER TABLE ppm.production_order
    ADD COLUMN released_at             TIMESTAMPTZ,
    ADD COLUMN released_by_employee_id INTEGER REFERENCES ppm.employee(employee_id),
    -- Business rule: a Released order must record when and by whom
    ADD CONSTRAINT po_release_recorded CHECK (
        order_status <> 'Released'
        OR (released_at IS NOT NULL AND released_by_employee_id IS NOT NULL)
    );

COMMENT ON COLUMN ppm.production_order.release_date IS 'Planned release date';
COMMENT ON COLUMN ppm.production_order.released_at IS 'Actual release date and time';
COMMENT ON COLUMN ppm.item.quantity_on_hand IS 'Usable (approved) stock on hand';
COMMENT ON COLUMN ppm.item.quantity_reserved IS 'Stock reserved for released production orders';

-- ---------- Test data: employees (TEST DATA, not from the case) ----------
INSERT INTO ppm.employee (employee_name, role) VALUES
    ('Test Planner A',    'Production Planner'),
    ('Test Supervisor B', 'Production Supervisor'),
    ('Test Operator C',   'Operator');

-- ---------- Test data: usable stock on hand (TEST DATA) ----------
-- Cable clips (RM1-150) are set low on purpose: after PO1-203 is released
-- (reserves 8), only 4 are left, so PO1-201 (needs 8) is blocked.
UPDATE ppm.item i SET quantity_on_hand = v.qty
FROM (VALUES
    ('FG1-100',   0),
    ('FG1-110',   0),
    ('SA1-100',  30),
    ('RM1-100',  40),
    ('RM1-110',  40),
    ('RM1-120', 100),
    ('RM1-130', 100),
    ('RM1-140',  60),
    ('RM1-150',  12)
) AS v(item_code, qty)
WHERE i.item_code = v.item_code;

COMMIT;

-- ---------- Check (run after): should show 4 new columns' data ----------
SELECT item_code, item_name, quantity_on_hand, quantity_reserved
FROM ppm.item ORDER BY item_code;
