import type { Metadata } from "next";
import type { MongoClient } from "mongodb";
import DailyChart from "../components/DailyChart";
import PageSky from "../components/PageSky";
import Scene from "../components/Scene";
import SiteFooter from "../components/SiteFooter";
import { connectToMongo } from "@/lib/mongodb";
import { readTotals, recentDays, type DayTotals } from "@/lib/stats";

export const metadata: Metadata = {
  title: "Totals | PhishFinder",
  description: "How many links PhishFinder has checked, and how many were flagged.",
};

// Read from the database on every visit, not once at build time
export const dynamic = "force-dynamic";

const DAYS_SHOWN = 30;

const number = (n: number) => n.toLocaleString("en-GB");
const longDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });

async function load() {
  let mongoClient: MongoClient | undefined;
  try {
    mongoClient = await connectToMongo();
    const db = mongoClient.db(process.env.DB_NAME || "phishdetect");
    const [days, sites, pages] = await Promise.all([
      readTotals(db),
      db.collection("source_blocklists").estimatedDocumentCount(),
      db.collection("blocked_links").estimatedDocumentCount(),
    ]);
    return { days, onBlocklists: sites + pages };
  } catch (error) {
    console.error("Could not load the totals:", error);
    return null;
  } finally {
    await mongoClient?.close();
  }
}

function Totals({ days, onBlocklists }: { days: DayTotals[]; onBlocklists: number }) {
  const sum = (key: "safe" | "suspicious" | "malicious" | "idle") =>
    days.reduce((total, day) => total + (day[key] ?? 0), 0);
  const rows = [
    { label: "Don’t open", value: sum("malicious") },
    { label: "Be careful", value: sum("suspicious") },
    { label: "No known threats", value: sum("safe") },
    { label: "No verdict", value: sum("idle") },
  ];
  const checked = rows.reduce((total, row) => total + row.value, 0);
  const recent = recentDays(days, DAYS_SHOWN);

  return (
    <>
      <h2 className="text-balance text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
        {number(checked)} {checked === 1 ? "check" : "checks"}
      </h2>
      <p className="mt-4 text-xl">
        {checked ? `Since ${longDate(days[0]._id)}, when counting began.` : "Counting starts with the next link."}
      </p>

      <dl className="mt-12 divide-y divide-white/25 border-y border-white/25 text-lg">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-8 py-4 sm:max-w-none">
            <dt>{row.label}</dt>
            <dd className="font-bold tabular-nums">{number(row.value)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 max-w-[62ch] text-white/80">
        A link checked twice counts twice. The totals hold no links and nothing about who checked
        them.
      </p>

      {recent.length > 1 && (
        <section className="mt-20">
          <h2 className="heading">Checks per day</h2>
          <DailyChart days={recent} />
        </section>
      )}

      <section className="mt-20">
        <h2 className="heading">{number(onBlocklists)} known bad sites and pages</h2>
        <p className="mt-4 max-w-[58ch] text-xl leading-relaxed">
          On the blocklists each link is compared with. They are updated every day.
        </p>
      </section>
    </>
  );
}

export default async function StatsPage() {
  const totals = await load();
  return (
    <Scene
      sky={
        <PageSky current="/stats" title="What’s been checked so far.">
          Everyone’s checks, counted together.
        </PageSky>
      }
    >
      <div className="wrap pb-20 pt-16 sm:pb-28 sm:pt-24">
        {totals ? (
          <Totals {...totals} />
        ) : (
          <p className="max-w-[58ch] text-xl font-bold">
            The totals can’t be loaded right now. Try again in a moment.
          </p>
        )}
      </div>
      <SiteFooter />
    </Scene>
  );
}
