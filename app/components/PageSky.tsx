import type { ReactNode } from "react";
import SiteHeader from "./SiteHeader";

/** The sky of every page except the home page, which has a taller one. */
export default function PageSky({
  current,
  title,
  children,
}: {
  current: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="wrap">
      <SiteHeader current={current} />
      <div className="pb-20 pt-12 sm:pb-24 sm:pt-16">
        <h1 className="max-w-[16ch] pr-16 sm:pr-0 text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          {title}
        </h1>
        <p className="mt-5 max-w-[46ch] pr-16 text-xl leading-relaxed sm:pr-0">{children}</p>
      </div>
    </div>
  );
}
