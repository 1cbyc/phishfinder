import type { Metadata } from "next";
import HistoryList from "../components/HistoryList";
import PageSky from "../components/PageSky";
import Scene from "../components/Scene";
import SiteFooter from "../components/SiteFooter";
import { MAX_HISTORY } from "@/lib/history";

export const metadata: Metadata = {
  title: "Your history | PhishFinder",
  description: "The links you checked in this browser.",
  robots: { index: false },
};

export default function HistoryPage() {
  return (
    <Scene
      sky={
        <PageSky current="/history" title="Links you’ve checked.">
          This list is saved only in this browser. Anyone who uses this browser can see it, so clear
          it on a shared computer.
        </PageSky>
      }
    >
      <div className="wrap min-h-[24rem] pb-20 pt-16 sm:pb-28 sm:pt-24">
        <HistoryList />
        <p className="mt-8 text-white/80">Keeps your latest {MAX_HISTORY} links.</p>
      </div>
      <SiteFooter />
    </Scene>
  );
}
