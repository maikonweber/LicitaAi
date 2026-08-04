import { Figtree, Syne } from "next/font/google";

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-landing-display",
  display: "swap",
});

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-landing-sans",
  display: "swap",
});

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${syne.variable} ${figtree.variable} landing-root bg-[var(--landing-bg)] text-[var(--landing-ink)] antialiased`}
    >
      {children}
    </div>
  );
}
