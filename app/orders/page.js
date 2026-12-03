// Screen 1: Production orders list with status filter
import Link from 'next/link';
import { getOrders, getStatusCounts, ORDER_STATUSES } from '@/lib/data';
import { formatDate } from '@/lib/format';
import StatusBadge from '@/app/StatusBadge';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Production orders | PPM Production Orders' };

export default async function OrdersPage({ searchParams }) {
  const sp = await searchParams;
  const status = ORDER_STATUSES.includes(sp.status) ? sp.status : null;
  const [orders, { all, counts }] = await Promise.all([getOrders(status), getStatusCounts()]);

  const filters = [{ label: 'All', value: null, n: all }, ...ORDER_STATUSES.map((s) => ({ label: s, value: s, n: counts[s] }))];

  return (
    <>
      <section className="card">
        <h1>Production orders</h1>
        <p className="hint">Open an order to review its routing and materials, then release it to the shop floor.</p>
      </section>

      <section className="card" aria-labelledby="orders_heading">
        <h2 id="filter_heading" className="label">Filter by status</h2>
        <nav aria-labelledby="filter_heading">
          <ul className="chips">
            {filters.map((f) => {
              const active = f.value === status;
              const href = f.value ? `/orders?status=${encodeURIComponent(f.value)}` : '/orders?status=all';
              return (
                <li key={f.label}>
                  <Link href={href} className={active ? 'chip chip-active' : 'chip'} aria-current={active ? 'page' : undefined}>
                    {f.label} ({f.n})
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <h2 id="orders_heading" className="sr-only">
          {status ? `${status} production orders` : 'All production orders'}
        </h2>
        <p className="hint" role="status">
          Showing {orders.length} {orders.length === 1 ? 'order' : 'orders'}{status ? ` with status ${status}` : ''}.
        </p>
        {orders.length > 0 && (
          <table>
            <caption className="sr-only">
              {status ? `${status} production orders` : 'All production orders'}, with item, quantity, planned release, sales order allocation and status
            </caption>
            <thead>
              <tr>
                <th scope="col">Production order</th>
                <th scope="col">Item</th>
                <th scope="col" className="num">Qty planned</th>
                <th scope="col">Planned release</th>
                <th scope="col">Allocated to sales order</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.production_order_id}>
                  <th scope="row">{o.production_order_id}</th>
                  <td>{o.item_code} · {o.item_name} <span className="sub">Routing rev {o.revision_no}</span></td>
                  <td className="num">{o.quantity_planned}</td>
                  <td>{formatDate(o.release_date)}</td>
                  <td>{o.allocated_to || 'Not allocated'}</td>
                  <td><StatusBadge status={o.order_status} /></td>
                  <td>
                    <Link href={`/orders/${encodeURIComponent(o.production_order_id)}`} className="target-link">
                      Open<span className="sr-only"> {o.production_order_id}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
