import './globals.css';
import Link from 'next/link';
export const metadata = { title: 'Education LMS' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en"><body className="bg-white text-slate-800">
      <header className="bg-navy-900 text-white"><nav className="mx-auto flex max-w-6xl items-center justify-between p-4">
        <Link href="/" className="text-xl font-semibold">Education LMS</Link>
        <div className="flex gap-6"><Link href="/courses">Courses</Link><Link href="/test-series">Test Series</Link><Link href="/login">Login</Link><Link href="/register">Register</Link></div>
      </nav></header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </body></html>
  );
}
