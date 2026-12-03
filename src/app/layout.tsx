import type { Metadata, Viewport } from "next";
import { Nunito, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Nunito carries headings and figures; Plus Jakarta Sans carries body text.
const display = Nunito({
  subsets: ["latin", "latin-ext", "vietnamese"],
  variable: "--font-display-face",
  display: "swap",
});

const body = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext", "vietnamese"],
  variable: "--font-body-face",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Ledgerly · Money manager", template: "%s · Ledgerly" },
  description: "Track accounts, spending, budgets and savings goals in one place.",
  applicationName: "Ledgerly",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2f9" },
    { media: "(prefers-color-scheme: dark)", color: "#090d18" },
  ],
};

// Runs before paint so the saved theme applies without a flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <div className="ribbons" aria-hidden="true">
          <span className="ribbon ribbon-1" />
          <span className="ribbon ribbon-2" />
          <span className="ribbon ribbon-3" />
          <span className="ribbon ribbon-4" />
        </div>
        {children}
      </body>
    </html>
  );
}
