import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import type { DailyAttendanceRecord } from "../../store/useAttendanceStore";
import {
  shortClock,
  toDateKey,
  verdictFor,
  verdictLabel,
  verdictStyles,
} from "./attendanceInsights";
import { DayDetail } from "./DayDetail";

/**
 * This week at a glance (Mon–Sun), for the employee attendance page.
 *
 * Each day shows whether the employee was early, on time, late or absent,
 * from the backend's daily records. Today is a raised gradient card with a
 * live status (pulsing dot while clocked in, tick once clocked out) and a thin
 * bar for how far through the day it is. Tap a day to see its details.
 */

type Phase = "idle" | "clocked_in" | "clocked_out";

const startOfWeek = (date: Date) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // back to Monday
  return d;
};

const isoWeekNumber = (date: Date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
};

export const WeekStrip = ({
  now,
  phase,
  records,
  startMinutes,
}: {
  now: Date;
  phase: Phase;
  records: DailyAttendanceRecord[];
  startMinutes: number | null;
}) => {
  const reduceMotion = useReducedMotion() ?? false;
  const todayKey = toDateKey(now);
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);
  const byDate = useMemo(
    () => new Map(records.map((r) => [r.date, r])),
    [records],
  );

  const monday = startOfWeek(now);
  const dayProgress =
    (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()) / 86_400;

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = toDateKey(d);
    const record = byDate.get(key);
    return {
      d,
      key,
      record,
      verdict: verdictFor(d, record, now, startMinutes),
      isToday: key === todayKey,
      isWeekend: d.getDay() === 0 || d.getDay() === 6,
    };
  });

  const selected = days.find((x) => x.key === selectedKey) ?? days.find((x) => x.isToday);

  return (
    <div className="mb-6 sm:mb-8">
      <div className="mb-3 flex items-baseline justify-between px-1">
        <p className="text-sm font-semibold text-slate-900">This week</p>
        <p className="text-xs font-medium text-slate-400">
          Week {isoWeekNumber(now)} · {now.toLocaleDateString("en-GB", { month: "long" })}
        </p>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
        {days.map(({ d, key, record, verdict, isToday, isWeekend }, i) => {
          const isSelected = key === selected?.key;
          const style = verdictStyles[verdict.kind];
          return (
            <motion.button
              type="button"
              key={key}
              onClick={() => setSelectedKey(key)}
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, type: "spring", stiffness: 300, damping: 26 }}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={isSelected}
              title={verdictLabel(verdict)}
              className={`relative flex flex-col items-center overflow-hidden rounded-2xl px-1 pb-3 pt-2.5 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-violet-400 sm:rounded-3xl sm:pb-4 sm:pt-3 ${
                isToday
                  ? "bg-gradient-to-b from-[#4A1D96] to-fuchsia-600 text-white shadow-lg shadow-violet-500/30 sm:-translate-y-1"
                  : isWeekend
                    ? "border border-dashed border-slate-200 bg-slate-50/60 text-slate-400"
                    : verdict.kind === "upcoming"
                      ? "border border-slate-100 bg-white text-slate-700"
                      : "border border-slate-100 bg-white text-slate-600"
              } ${isSelected && !isToday ? "ring-2 ring-violet-300" : ""} ${
                isSelected && isToday ? "ring-2 ring-violet-200 ring-offset-2" : ""
              }`}
            >
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider sm:text-[11px] ${
                  isToday ? "text-white/75" : ""
                }`}
              >
                {d.toLocaleDateString("en-GB", { weekday: "short" })}
              </span>
              <span className="mt-0.5 text-lg font-bold tabular-nums leading-tight sm:text-2xl">
                {d.getDate()}
              </span>

              {/* Status under the date */}
              <span className="mt-1 flex h-4 items-center justify-center gap-1">
                {isToday ? (
                  phase === "clocked_in" ? (
                    <span className="relative flex h-2 w-2">
                      {!reduceMotion && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-80" />
                      )}
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                    </span>
                  ) : phase === "clocked_out" ? (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/25">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  ) : (
                    <span className="h-2 w-2 rounded-full border-2 border-white/70" />
                  )
                ) : isWeekend && verdict.kind === "weekend" ? (
                  <span className="text-[9px] font-semibold uppercase tracking-wide">Off</span>
                ) : verdict.kind === "upcoming" ? null : (
                  <>
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
                    <span className="hidden text-[10px] font-medium tabular-nums sm:inline">
                      {record?.clockInTime ? shortClock(record.clockInTime) : ""}
                    </span>
                  </>
                )}
              </span>

              {/* Today's verdict colour as a small top accent */}
              {isToday && verdict.kind !== "today_pending" && (
                <span className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ring-2 ring-white/60 ${style.dot}`} />
              )}

              {isToday && (
                <span className="absolute inset-x-2 bottom-1.5 h-0.5 overflow-hidden rounded-full bg-white/20">
                  <span
                    className="block h-full rounded-full bg-white/80 transition-[width] duration-1000 ease-linear"
                    style={{ width: `${Math.round(dayProgress * 1000) / 10}%` }}
                  />
                </span>
              )}
            </motion.button>
          );
        })}
      </div>

      <div className="mt-3">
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
