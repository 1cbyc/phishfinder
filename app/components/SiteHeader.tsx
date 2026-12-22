import Link from "next/link";
import Bobber from "./Bobber";

const PAGES = [
  { href: "/batch", label: "Check many" },
  { href: "/history", label: "History" },
  { href: "/stats", label: "Totals" },
  { href: "/#checks", label: "How it checks" },
];

export default function SiteHeader({ current }: { current?: string }) {
  return (
    <header className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-6 sm:pt-8">
      <Link href="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
        <Bobber className="h-9 w-auto" />
        PhishFinder
      </Link>
      <nav aria-label="Main" className="flex flex-wrap gap-x-6 gap-y-2">
        {PAGES.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className="link aria-[current=page]:font-bold aria-[current=page]:decoration-[3px]"
            aria-current={href === current ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
