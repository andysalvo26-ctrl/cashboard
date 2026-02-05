import './globals.css';
import { Raleway, Rubik } from 'next/font/google';

// Brand fonts from lib/brand/brand.ts
const raleway = Raleway({
  subsets: ['latin'],
  variable: '--font-raleway',
  weight: ['300', '400', '500', '600'],
  display: 'swap',
});

const rubik = Rubik({
  subsets: ['latin'],
  variable: '--font-rubik',
  weight: ['300', '400', '500'],
  display: 'swap',
});

export const metadata = {
  title: 'Threadline',
  description: 'Chat with AI, create Sources to ground future thinking',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${raleway.variable} ${rubik.variable}`}>
      <body>{children}</body>
    </html>
  );
}
