import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="card">
      <h1>Production order not found</h1>
      <p><Link href="/orders">Back to production orders</Link></p>
    </section>
  );
}
