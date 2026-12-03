# PPM Production Orders & Work Release (Group 1)

ISBA 3720, Fall 2026. A small web app that lets a production planner or supervisor
review a planned production order and **release it to the shop floor**.

**The business transaction (one database transaction):**

1. Check the order is **Planned**, its routing is **Released**, the employee is a planner or supervisor,
   and every component has enough **usable material** (on hand minus reserved).
2. **Reserve** the materials (`item.quantity_reserved`).
3. Set `production_order.order_status = 'Released'`, `released_at`, and `released_by_employee_id`.
4. Create one `production_item` per planned unit (barcodes `PI-PO1-203-001` ...).

If any check fails, nothing is saved and the screen shows an error message.

## Screens

| Screen | URL | What it does |
|---|---|---|
| 1. Production orders | `/orders` | Lists all orders with a status filter |
| 2. Order detail + release | `/orders/PO1-203` | Routing, material check, release panel, confirmation dialog |
| 3. Release result | `/orders/PO1-203?released=1` | Success message, Released status, the units created |

## Tech

- Next.js 15 (App Router) with server components and a server action for the release
- PostgreSQL on Supabase (schema `ppm`), accessed with `pg` **only on the server**
- Hosted on Vercel

## Folder guide

| Path | What's in it |
|---|---|
| `app/orders/page.js` | Screen 1 |
| `app/orders/[id]/page.js` | Screens 2 and 3 |
| `app/orders/[id]/ReleasePanel.js` | "Released by" field, validation, confirmation dialog |
| `app/orders/[id]/actions.js` | The release transaction and all business rules |
| `lib/data.js` | Read queries |
| `lib/db.js` | Database connection (reads `DATABASE_URL`) |
| `sql/01_add_release_columns_and_test_data.sql` | Adds 4 columns + test data. Run once. |
| `sql/02_reset_demo.sql` | Optional: puts released orders back to Planned |

## Setup

### 1. Database (once)

In Supabase, open **SQL Editor**, paste `sql/01_add_release_columns_and_test_data.sql`, and click **Run**.
It adds `item.quantity_on_hand`, `item.quantity_reserved`, `production_order.released_at`,
`production_order.released_by_employee_id`, 3 test employees and test stock quantities.

### 2. Connection string (keep it secret)

Supabase → **Connect** → **Transaction pooler** → copy the **URI** (port 6543) and put your
database password in place of `[YOUR-PASSWORD]`.
Use the pooler, not "Direct connection": Vercel can't reach the direct address.

### 3. Run locally (optional)

```bash
npm install
cp .env.example .env.local   # then paste your connection string into .env.local
npm run dev                  # open http://localhost:3000
```

### 4. Deploy to Vercel

1. Push this folder to your GitHub repository.
2. Vercel → **Add New → Project** → import the repository.
3. Under **Environment Variables**, add `DATABASE_URL` = your connection string.
4. Click **Deploy**.

## Security

- The password is only in the `DATABASE_URL` environment variable (Vercel settings or `.env.local`).
- `.env.local` is in `.gitignore`, so it never goes to GitHub.
- `lib/db.js` imports `server-only`, so the database code can't be bundled into the browser.
- All SQL uses parameters (`$1`), never string-built values.
