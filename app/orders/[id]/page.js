// Screen 2 + 3: Production order detail, release panel, and release result
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getOrder, getAllocations, getRoutingSteps, getMaterialCheck, getUnits, getReleasers,
} from '@/lib/data';
import { formatDate, formatDateTime } from '@/lib/format';
import StatusBadge from '@/app/StatusBadge';
import ReleasePanel from './ReleasePanel';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { id } = await params;
  return { title: `${decodeURIComponent(id)} | PPM Production Orders` };
}

function errorMessage(code, order, materials) {
  const id = order.production_order_id;
  switch (code) {
    case 'not_planned':
      return `${id} can't be released: it is already ${order.order_status}. Only Planned orders can be released.`;
    case 'routing':
      return `${id} can't be released: its routing revision ${order.revision_no} is ${order.routing_status}, not Approved.`;
    case 'employee':
      return 'Select a production planner or supervisor before releasing. Only those roles can release orders.';
    case 'shortage': {
      const short = materials
        .filter((m) => m.required > m.available)
        .map((m) => `${m.item_code} ${m.item_name} (needs ${m.required}, ${Math.max(m.available, 0)} available)`);
      return `${id} can't be released: not enough usable material. Short: ${short.join('; ') || 'see the material check'}. Nothing was changed.`;
    }
    case 'not_found':
      return 'That production order no longer exists.';
    default:
      return 'Something went wrong while saving to the database. Nothing was changed. Please try again.';
  }
}

export default async function OrderPage({ params, searchParams }) {
  const { id: rawId } = await params;
  const sp = await searchParams;
  const id = decodeURIComponent(rawId);

  const order = await getOrder(id);
  if (!order) notFound();

  const [allocations, steps, materials, units, releasers] = await Promise.all([
    getAllocations(id), getRoutingSteps(order.routing_id), getMaterialCheck(id), getUnits(id), getReleasers(),
  ]);

  const isPlanned = order.order_status === 'Planned';
  const routingOk = order.routing_status === 'Approved';
  const materialsOk = materials.every((m) => m.required <= m.available);
  const allocatedQty = allocations.reduce((sum, a) => sum + a.allocated_quantity, 0);
  const justReleased = sp.released === '1' && order.order_status === 'Released';
  const error = typeof sp.error === 'string' ? errorMessage(sp.error, order, materials) : null;

  return (
    <>
      <p><Link href="/orders?status=all" className="target-link">← Back to production orders</Link></p>

      {justReleased && (
        <div className="banner banner-success" role="status">
          <strong>✓ {order.production_order_id} released</strong> on {formatDateTime(order.released_at)} by{' '}
          {order.released_by_name}. {units.length} units created: {units[0]?.barcode} to {units[units.length - 1]?.barcode}.
          Materials reserved.
        </div>
      )}
      {error && (
        <div className="banner banner-error" role="alert">
          <strong>✕ Release failed.</strong> {error}
        </div>
      )}

      <section className="card" aria-labelledby="order_heading">
        <div className="card-head">
          <h1 id="order_heading">{order.production_order_id} · {order.item_name}</h1>
          <StatusBadge status={order.order_status} />
        </div>
        <dl className="facts">
          <div><dt>Item</dt><dd>{order.item_code}</dd></div>
          <div><dt>Routing revision</dt><dd>{order.revision_no} ({order.routing_status})</dd></div>
          <div><dt>Quantity planned</dt><dd>{order.quantity_planned}</dd></div>
          <div><dt>Planned release date</dt><dd>{formatDate(order.release_date)}</dd></div>
          <div>
            <dt>Allocated to</dt>
            <dd>
              {allocations.length === 0
                ? 'Not allocated'
                : allocations.map((a) => `${a.sales_order_id} (${a.customer_name})`).join(', ')}
            </dd>
          </div>
          <div><dt>Allocated quantity</dt><dd>{allocatedQty}</dd></div>
          <div><dt>Released</dt><dd>{order.released_at ? formatDateTime(order.released_at) : 'Not yet'}</dd></div>
          <div><dt>Released by</dt><dd>{order.released_by_name ? `${order.released_by_name} (${order.released_by_role})` : '—'}</dd></div>
        </dl>
      </section>

      <div className="grid-2">
        <section className="card" aria-labelledby="routing_heading">
          <h2 id="routing_heading">Routing {order.item_code} rev {order.revision_no} · {steps.length} steps</h2>
          <table>
            <caption className="sr-only">Routing steps in order</caption>
            <thead>
              <tr><th scope="col">Seq</th><th scope="col">Operation</th><th scope="col">Name</th><th scope="col">Inspection</th></tr>
            </thead>
            <tbody>
              {steps.map((s) => (
                <tr key={s.sequence_no}>
                  <td>{s.sequence_no}</td>
                  <td>{s.operation_id}</td>
                  <td>{s.operation_name}</td>
                  <td className="nowrap">{s.requires_inspection ? '✓ Required' : '— No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card" aria-labelledby="release_heading">
          <h2 id="release_heading">Release to shop floor</h2>
          {isPlanned && (
            <ul className="checklist">
              <li className="ok">✓ Status is Planned</li>
              <li className={routingOk ? 'ok' : 'bad'}>
                {routingOk ? '✓' : '✕'} Routing rev {order.revision_no} is {order.routing_status}
              </li>
              <li className={materialsOk ? 'ok' : 'bad'}>
                {materialsOk ? '✓ Enough usable material for every component' : '✕ Not enough usable material: release will be blocked'}
              </li>
            </ul>
          )}

          <h3 id="material_heading">Material check</h3>
          <table aria-labelledby="material_heading">
            <thead>
              <tr>
                <th scope="col">Component</th>
                <th scope="col" className="num">Per unit</th>
                <th scope="col" className="num">Required</th>
                <th scope="col" className="num">On hand</th>
                <th scope="col" className="num">Reserved</th>
                <th scope="col" className="num">Available</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => {
                const enough = m.required <= m.available;
                return (
                  <tr key={m.item_code}>
                    <th scope="row">{m.item_code}<span className="sub">{m.item_name}</span></th>
                    <td className="num">{m.quantity_per}</td>
                    <td className="num">{m.required}</td>
                    <td className="num">{m.quantity_on_hand}</td>
                    <td className="num">{m.quantity_reserved}</td>
                    <td className="num">{m.available}</td>
                    <td className={`nowrap ${!isPlanned ? '' : enough ? 'ok' : 'bad'}`}>
                      {!isPlanned ? 'Reserved' : enough ? '✓ OK' : `✕ Short ${m.required - m.available}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {isPlanned ? (
            <>
              <p className="hint">Will create {order.quantity_planned} units (one per planned unit).</p>
              <ReleasePanel
                order={order}
                releasers={releasers}
                materials={materials}
                canRelease={isPlanned && routingOk}
              />
            </>
          ) : (
            <p className="already" role="note">
              <strong>Already {order.order_status.toLowerCase()}.</strong> Released orders can't be released again.
            </p>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="units_heading">
        <h2 id="units_heading">Units · {units.length} created at release</h2>
        {units.length === 0 ? (
          <p className="hint">No units yet. Units are created when the order is released.</p>
        ) : (
          <table>
            <caption className="sr-only">Production units created at release, with barcode and last recorded stage</caption>
            <thead>
              <tr><th scope="col">Barcode</th><th scope="col">Last recorded stage</th></tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.production_item_id}>
                  <td className="mono">{u.barcode}</td>
                  <td>{u.steps_recorded === 0 ? 'No steps recorded yet' : `${u.steps_recorded} steps recorded`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
