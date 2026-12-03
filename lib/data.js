// Read queries used by the screens. Every value shown on screen comes from here.
import 'server-only';
import { query } from './db';

export const ORDER_STATUSES = ['Planned', 'Released', 'In Progress', 'Completed', 'Closed', 'Cancelled'];
export const RELEASER_ROLES = ['Production Planner', 'Production Supervisor'];

// Screen 1: all production orders, with item, routing and the sales order they are allocated to
export async function getOrders(status) {
  const params = [];
  let where = '';
  if (status && ORDER_STATUSES.includes(status)) {
    params.push(status);
    where = 'WHERE po.order_status = $1';
  }
  return query(
    `SELECT po.production_order_id, po.quantity_planned, po.release_date, po.order_status,
            i.item_code, i.item_name, r.revision_no,
            COALESCE(string_agg(l.sales_order_id || ' (' || pa.allocated_quantity || ')', ', '
                     ORDER BY l.sales_order_id), '') AS allocated_to
       FROM ppm.production_order po
       JOIN ppm.routing r ON r.routing_id = po.routing_id
       JOIN ppm.item i ON i.item_id = r.item_id
       LEFT JOIN ppm.production_allocation pa ON pa.production_order_id = po.production_order_id
       LEFT JOIN ppm.sales_order_line l ON l.sales_order_line_id = pa.sales_order_line_id
       ${where}
      GROUP BY po.production_order_id, i.item_code, i.item_name, r.revision_no
      ORDER BY po.production_order_id`,
    params
  );
}

// Counts for the status filter (derived: COUNT of production_order by order_status)
export async function getStatusCounts() {
  const rows = await query(
    `SELECT order_status, COUNT(*)::int AS n FROM ppm.production_order GROUP BY order_status`
  );
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  let all = 0;
  for (const r of rows) {
    counts[r.order_status] = r.n;
    all += r.n;
  }
  return { all, counts };
}

// Screen 2: one production order with item, routing, allocation and release info
export async function getOrder(id) {
  const rows = await query(
    `SELECT po.production_order_id, po.quantity_planned, po.release_date, po.order_status,
            po.released_at, po.routing_id,
            e.employee_name AS released_by_name, e.role AS released_by_role,
            i.item_id, i.item_code, i.item_name,
            r.revision_no, r.routing_status
       FROM ppm.production_order po
       JOIN ppm.routing r ON r.routing_id = po.routing_id
       JOIN ppm.item i ON i.item_id = r.item_id
       LEFT JOIN ppm.employee e ON e.employee_id = po.released_by_employee_id
      WHERE po.production_order_id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function getAllocations(id) {
  return query(
    `SELECT so.sales_order_id, so.customer_name, l.quantity_ordered, pa.allocated_quantity
       FROM ppm.production_allocation pa
       JOIN ppm.sales_order_line l ON l.sales_order_line_id = pa.sales_order_line_id
       JOIN ppm.sales_order so ON so.sales_order_id = l.sales_order_id
      WHERE pa.production_order_id = $1
      ORDER BY so.sales_order_id`,
    [id]
  );
}

export async function getRoutingSteps(routingId) {
  return query(
    `SELECT rs.sequence_no, rs.operation_id, o.operation_name, rs.requires_inspection
       FROM ppm.routing_step rs
       JOIN ppm.operation o ON o.operation_id = rs.operation_id
      WHERE rs.routing_id = $1
      ORDER BY rs.sequence_no`,
    [routingId]
  );
}

// Material check: direct BOM components of the item being made.
// required = quantity_per x quantity_planned (rounded up); available = on hand - reserved
export async function getMaterialCheck(id) {
  return query(
    `SELECT c.item_code, c.item_name, b.quantity_per::float AS quantity_per,
            CEIL(b.quantity_per * po.quantity_planned)::int AS required,
            c.quantity_on_hand, c.quantity_reserved,
            (c.quantity_on_hand - c.quantity_reserved) AS available
       FROM ppm.production_order po
       JOIN ppm.routing r ON r.routing_id = po.routing_id
       JOIN ppm.bom_component b ON b.parent_item_id = r.item_id
       JOIN ppm.item c ON c.item_id = b.component_item_id
      WHERE po.production_order_id = $1
      ORDER BY c.item_code`,
    [id]
  );
}

// Units created at release, with how many shop-floor steps have been recorded
export async function getUnits(id) {
  return query(
    `SELECT pi.production_item_id, pi.barcode, COUNT(oa.activity_id)::int AS steps_recorded
       FROM ppm.production_item pi
       LEFT JOIN ppm.operation_activity oa ON oa.production_item_id = pi.production_item_id
      WHERE pi.production_order_id = $1
      GROUP BY pi.production_item_id, pi.barcode
      ORDER BY pi.barcode`,
    [id]
  );
}

// Only planners and supervisors may release orders
export async function getReleasers() {
  return query(
    `SELECT employee_id, employee_name, role
       FROM ppm.employee
      WHERE role = ANY($1)
      ORDER BY employee_name`,
    [RELEASER_ROLES]
  );
}
