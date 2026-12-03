import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import type { MyAttendance } from "../../store/useAttendanceStore";
import {
  type Verdict,
  formatClock,
  toDateKey,
  verdictFor,
  verdictLabel,
  verdictStyles,
} from "./attendanceInsights";
import { DayDetail } from "./DayDetail";

/**
 * The staff member's month: counts of early / on-time / late / absent days,
 * attendance rate and time worked, plus a calendar coloured by verdict.
 * Tap a day for its clock-in / clock-out details.
 */

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const MonthOverview = ({
  data,
  now,
  startMinutes,
}: {
  data: MyAttendance;
  now: Date;
  startMinutes: number | null;
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const year = data.year || now.getFullYear();
  const monthIndex = (data.month || now.getMonth() + 1) - 1;

  const byDate = useMemo(
    () => new Map(data.dailyAttendance.map((r) => [r.date, r])),
    [data.dailyAttendance],
  );

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7;

  const cells = Array.from({ length: daysInMonth }, (_, i) => {
    const d = new Date(year, monthIndex, i + 1);
    const key = toDateKey(d);
    const record = byDate.get(key);
    return { d, key, record, verdict: verdictFor(d, record, now, startMinutes) };
  });

  const count = (kind: Verdict["kind"]) =>
    cells.filter((c) => c.verdict.kind === kind).length;
  const early = count("early");
  const onTime = count("on_time");
  const late = count("late");
  const absent = count("absent");

  const stats: { label: string; value: string | number; tone: string }[] = [
    { label: "Early", value: early, tone: "text-sky-700 bg-sky-50" },
    { label: "On time", value: onTime, tone: "text-emerald-700 bg-emerald-50" },
    { label: "Late", value: late, tone: "text-amber-700 bg-amber-50" },
    { label: "Absent", value: absent, tone: "text-rose-600 bg-rose-50" },
  ];

  const selected = cells.find((c) => c.key === selectedKey);
  const todayKey = toDateKey(now);

  return (
    <div className="mt-6 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:rounded-[2rem] sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {new Date(year, monthIndex, 1).toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {startMinutes !== null
              ? `Work starts at ${formatClock(startMinutes)}`
              : "Your attendance this month"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold tabular-nums text-slate-900">
            {data.summary?.attendanceRate ?? "—"}
          </p>
          <p className="text-[11px] text-slate-500">
            attendance · {data.summary?.totalTimeSpent ?? "0h"} worked
          </p>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-4 gap-2">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-2xl px-2 py-2.5 text-center ${s.tone}`}>
            <p className="text-lg font-bold tabular-nums leading-tight">{s.value}</p>
            <p className="text-[11px] font-medium">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {w}
          </span>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {cells.map(({ d, key, verdict }) => {
          const style = verdictStyles[verdict.kind];
          const isToday = key === todayKey;
          const isSelected = key === selectedKey;
          const muted =
            verdict.kind === "weekend" ||
            verdict.kind === "upcoming" ||
            verdict.kind === "no_data";
          return (
            <button
              type="button"
              key={key}
              onClick={() => setSelectedKey(isSelected ? null : key)}
              title={`${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })} · ${verdictLabel(verdict)}`}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-xs font-semibold tabular-nums outline-none transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-violet-400 ${
                muted ? "text-slate-400" : "text-slate-700"
              } ${isToday ? "bg-violet-50 text-violet-700" : ""} ${
                isSelected ? "ring-2 ring-violet-300" : ""
              }`}
            >
              {d.getDate()}
              {!muted && (
                <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${style.dot}`} />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <AnimatePresence mode="wait" initial={false}>
          {selected && (
            <DayDetail
              key={selected.key}
              date={selected.d}
              record={selected.record}
              verdict={selected.verdict}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
