'use server';
// The "Release to shop floor" transaction. Runs on the server only.
// Every business rule is re-checked here, inside one database transaction,
// even though the screen also checks them. If any check fails, nothing is saved.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { pool } from '@/lib/db';
import { RELEASER_ROLES } from '@/lib/data';

export async function releaseOrder(formData) {
  const id = String(formData.get('production_order_id') ?? '');
  const employeeId = Number.parseInt(String(formData.get('released_by_employee_id') ?? ''), 10);

  // Rule: an employee must be selected
  if (!Number.isInteger(employeeId)) {
    redirect(`/orders/${encodeURIComponent(id)}?error=employee`);
  }

  let outcome = 'db';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Lock the order so two people can't release it at the same time
    const { rows: orders } = await client.query(
      `SELECT po.production_order_id, po.order_status, po.quantity_planned,
              r.routing_status, r.item_id
         FROM ppm.production_order po
         JOIN ppm.routing r ON r.routing_id = po.routing_id
        WHERE po.production_order_id = $1
          FOR UPDATE OF po`,
      [id]
    );
    const order = orders[0];

    // Rule checks, in order
    const { rows: emps } = await client.query(
      `SELECT employee_id FROM ppm.employee WHERE employee_id = $1 AND role = ANY($2)`,
      [employeeId, RELEASER_ROLES]
    );

    if (!order) outcome = 'not_found';
    else if (order.order_status !== 'Planned') outcome = 'not_planned';
    else if (order.routing_status !== 'Released') outcome = 'routing';
    else if (emps.length === 0) outcome = 'employee';
    else {
      // Material check: lock the component rows, then compare required vs available
      const { rows: parts } = await client.query(
        `SELECT c.item_id, c.item_code,
                CEIL(b.quantity_per * $2::int)::int AS required,
                c.quantity_on_hand - c.quantity_reserved AS available
           FROM ppm.bom_component b
           JOIN ppm.item c ON c.item_id = b.component_item_id
          WHERE b.parent_item_id = $1
            FOR UPDATE OF c`,
        [order.item_id, order.quantity_planned]
      );
      const short = parts.filter((p) => p.required > p.available);

      if (short.length > 0) {
        outcome = 'shortage';
      } else {
        // 1) Reserve the materials
        for (const p of parts) {
          await client.query(
            `UPDATE ppm.item SET quantity_reserved = quantity_reserved + $2 WHERE item_id = $1`,
            [p.item_id, p.required]
          );
        }
        // 2) Release the order: status, actual release time, who released it
        await client.query(
          `UPDATE ppm.production_order
              SET order_status = 'Released', released_at = now(), released_by_employee_id = $2
            WHERE production_order_id = $1`,
          [id, employeeId]
        );
        // 3) Create one production unit per planned unit: PI-PO1-203-001 ... -008
        await client.query(
          `INSERT INTO ppm.production_item (production_order_id, barcode)
           SELECT $1::varchar, 'PI-' || $1::varchar || '-' || lpad(n::text, 3, '0')
             FROM generate_series(1, $2::int) AS n`,
          [id, order.quantity_planned]
        );
        outcome = 'released';
      }
    }

    if (outcome === 'released') await client.query('COMMIT');
    else await client.query('ROLLBACK');
  } catch (err) {
    console.error('Release failed:', err.message);
    await client.query('ROLLBACK').catch(() => {});
    outcome = 'db';
  } finally {
    client.release();
  }

  revalidatePath('/orders');
  revalidatePath(`/orders/${id}`);
  if (outcome === 'released') redirect(`/orders/${encodeURIComponent(id)}?released=1`);
  redirect(`/orders/${encodeURIComponent(id)}?error=${outcome}`);
}
