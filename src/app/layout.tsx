import type { Metadata, Viewport } from "next";
import { Figtree, Inter } from "next/font/google";
import "./globals.css";
import { PortalStateProvider } from "@/components/providers/PortalStateProvider";
import { Navbar } from "@/components/layout/Navbar";
import { SavedJobsDrawer } from "@/components/layout/SavedJobsDrawer";
import { Footer } from "@/components/layout/Footer";
import { LIVE, siteCounts } from "@/lib/jobs/source";
import { ToastViewport } from "@/components/ui/ToastViewport";

// Figtree carries the headlines and the wordmark; Inter carries everything people read and scan.
const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Express Jobs: find your next job in India",
    template: "%s | Express Jobs",
  },
  description:
    "Open roles in engineering, AI, product, marketing, consulting and finance across India. Check your resume against any listing in your browser, or search from your AI app.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ color: "#0b1530" }],
};

// Applies the saved theme before first paint so there is no flash of the wrong colours.
const THEME_INIT_SCRIPT = `(function(){try{var t=(localStorage.getItem("expressjobs:theme")||localStorage.getItem("careersetu:theme"));document.documentElement.dataset.theme=t==="green"?"green":"blue";}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const counts = await siteCounts();
  return (
    <html
      lang="en-IN"
      data-theme="blue"
      suppressHydrationWarning
      className={`${figtree.variable} ${inter.variable} scroll-pt-20`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-bg font-sans text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to content
        </a>
        <PortalStateProvider>
          <Navbar counts={counts} showPay={!LIVE} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <Footer />
          <SavedJobsDrawer />
          <ToastViewport />
        </PortalStateProvider>
      </body>
    </html>
  );
}
