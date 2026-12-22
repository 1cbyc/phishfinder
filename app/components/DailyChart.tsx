"use client";

import { useState } from "react";
import type { Day } from "@/lib/stats";

const shortDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const describe = ({ date, checked, flagged }: Day) =>
  `${shortDate(date)}: ${checked.toLocaleString("en-GB")} checked, ${flagged.toLocaleString("en-GB")} flagged`;

/** One column per day. Point at a day, or open the table, for its numbers. */
export default function DailyChart({ days }: { days: Day[] }) {
  const [picked, setPicked] = useState<Day | null>(null);
  const shown = picked ?? days[days.length - 1];
  const most = Math.max(1, ...days.map((day) => day.checked));

  return (
    <div className="mt-6">
      <p className="text-lg tabular-nums">{describe(shown)}</p>
      <div className="mt-4 flex h-48 border-b border-white/50" onPointerLeave={() => setPicked(null)} aria-hidden="true">
        {days.map((day) => (
          <div
            key={day.date}
            className="flex min-w-0 flex-1 items-end justify-center px-px"
            onPointerEnter={() => setPicked(day)}
            onPointerDown={() => setPicked(day)}
          >
            {day.checked > 0 && (
              <div
                className={`min-h-[3px] w-full max-w-6 rounded-t ${day === shown ? "bg-white" : "bg-white/60"}`}
                style={{ height: `${(day.checked / most) * 100}%` }}
              />
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-white/80" aria-hidden="true">
        <span>{shortDate(days[0].date)}</span>
        <span>{shortDate(days[days.length - 1].date)}</span>
      </div>

      <details className="mt-5">
        <summary className="link w-fit cursor-pointer text-lg">Show as a table</summary>
        <table className="mt-4 w-full max-w-md text-left tabular-nums">
          <thead>
            <tr>
              <th className="py-1">Day</th>
              <th className="py-1 text-right">Checked</th>
              <th className="py-1 text-right">Flagged</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((day) => (
              <tr key={day.date} className="border-t border-white/25">
                <td className="py-1">{shortDate(day.date)}</td>
                <td className="py-1 text-right">{day.checked.toLocaleString("en-GB")}</td>
                <td className="py-1 text-right">{day.flagged.toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
