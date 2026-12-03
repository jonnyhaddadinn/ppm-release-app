import Link from 'next/link';
import './globals.css';

export const metadata = {
  title: 'PPM Production Orders & Work Release',
  description: 'Release production orders to the shop floor (ISBA 3720, Group 1)',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to main content</a>
        <header className="topbar">
          <span className="brand">PPM · Production Orders &amp; Work Release</span>
          <nav aria-label="Main">
            <Link href="/orders">Production orders</Link>
          </nav>
        </header>
        <main id="main" className="container">{children}</main>
      </body>
    </html>
  );
}
