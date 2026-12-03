-- =====================================================================
-- PPM Group 1 - Reset the demo (OPTIONAL)
-- Puts every Released order back to Planned, deletes the units created
-- at release, and clears material reservations. Use it only if you need
-- to re-record your demo video. Run in Supabase SQL Editor.
-- (Only safe while no shop-floor activity has been recorded for the units.)
-- =====================================================================

BEGIN;

DELETE FROM ppm.production_item pi
USING ppm.production_order po
WHERE pi.production_order_id = po.production_order_id
  AND po.order_status = 'Released';

UPDATE ppm.production_order
SET order_status = 'Planned', released_at = NULL, released_by_employee_id = NULL
WHERE order_status = 'Released';

UPDATE ppm.item SET quantity_reserved = 0;

COMMIT;

SELECT production_order_id, order_status, released_at FROM ppm.production_order ORDER BY 1;
