import type { DailyAttendanceRecord } from "../../store/useAttendanceStore";

/**
 * Turns the backend's daily attendance records into per-day verdicts
 * (early / on time / late / absent) for staff.
 *
 * The backend reports `isLate` and `lateMinutes`, but not the official start
 * time. We infer the start time from any late day (clock-in minus lateMinutes),
 * which lets us also say how *early* someone was on other days. If there's no
 * late day to infer from, on-time days are shown as "On time" without minutes.
 */

export type Verdict =
  | { kind: "early"; minutes: number }
  | { kind: "on_time" }
  | { kind: "late"; minutes: number }
  | { kind: "absent" }
  | { kind: "weekend" }
  | { kind: "upcoming" }
  | { kind: "today_pending" }
  | { kind: "no_data" };

export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const clockToSeconds = (value: string | null | undefined): number | null => {
  if (!value) return null;
  const m = String(value).trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] || 0);
};

/** Official start time in minutes after midnight, inferred from late days. */
export const inferStartMinutes = (
  records: DailyAttendanceRecord[],
): number | null => {
  const counts = new Map<number, number>();
  for (const r of records) {
    if (!r.isLate || !(r.lateMinutes > 0)) continue;
    const secs = clockToSeconds(r.clockInTime);
    if (secs === null) continue;
    const start = Math.floor(secs / 60) - r.lateMinutes;
    // Allow for the backend rounding lateMinutes down.
    const rounded = Math.round(start / 5) * 5;
    if (rounded < 0 || rounded >= 24 * 60) continue;
    counts.set(rounded, (counts.get(rounded) || 0) + 1);
  }
  let best: number | null = null;
  let bestCount = 0;
  counts.forEach((count, start) => {
    if (count > bestCount) {
      best = start;
      bestCount = count;
    }
  });
  return best;
};

export const verdictFor = (
  date: Date,
  record: DailyAttendanceRecord | undefined,
  now: Date,
  startMinutes: number | null,
): Verdict => {
  const key = toDateKey(date);
  const todayKey = toDateKey(now);
  const isWeekend = date.getDay() === 0 || date.getDay() === 6;
  const clockIn = clockToSeconds(record?.clockInTime);

  if (clockIn !== null) {
    if (record?.isLate || String(record?.status).toLowerCase() === "late") {
      return { kind: "late", minutes: Math.max(0, record?.lateMinutes || 0) };
    }
    if (startMinutes !== null) {
      const early = startMinutes - Math.floor(clockIn / 60);
      if (early >= 1) return { kind: "early", minutes: early };
    }
    return { kind: "on_time" };
  }

  if (key === todayKey) return { kind: "today_pending" };
  if (key > todayKey) return isWeekend ? { kind: "weekend" } : { kind: "upcoming" };
  if (isWeekend && !record) return { kind: "weekend" };
  if (record && String(record.status).toLowerCase() === "absent") {
    return { kind: "absent" };
  }
  return record ? { kind: "absent" } : { kind: "no_data" };
};

export const formatMinutes = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

export const formatClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
    minutes % 60,
  ).padStart(2, "0")}`;

export const verdictLabel = (v: Verdict) => {
  switch (v.kind) {
    case "early":
      return `Early by ${formatMinutes(v.minutes)}`;
    case "on_time":
      return "On time";
    case "late":
      return v.minutes > 0 ? `Late by ${formatMinutes(v.minutes)}` : "Late";
    case "absent":
      return "Absent";
    case "weekend":
      return "Weekend";
    case "upcoming":
      return "Upcoming";
    case "today_pending":
      return "Not checked in yet";
    default:
      return "No record";
  }
};

/** Tailwind classes per verdict: solid dot, soft badge. */
export const verdictStyles: Record<
  Verdict["kind"],
  { dot: string; badge: string }
> = {
  early: { dot: "bg-sky-500", badge: "bg-sky-50 text-sky-700 ring-sky-100" },
  on_time: { dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 ring-emerald-100" },
  late: { dot: "bg-amber-500", badge: "bg-amber-50 text-amber-700 ring-amber-100" },
  absent: { dot: "bg-rose-400", badge: "bg-rose-50 text-rose-600 ring-rose-100" },
  weekend: { dot: "bg-slate-200", badge: "bg-slate-50 text-slate-500 ring-slate-100" },
  upcoming: { dot: "bg-transparent ring-1 ring-slate-300", badge: "bg-white text-slate-500 ring-slate-200" },
  today_pending: { dot: "bg-violet-400", badge: "bg-violet-50 text-violet-700 ring-violet-100" },
  no_data: { dot: "bg-slate-200", badge: "bg-slate-50 text-slate-500 ring-slate-100" },
};

export const shortClock = (value: string | null | undefined) => {
  const secs = clockToSeconds(value);
  if (secs === null) return "—";
  return formatClock(Math.floor(secs / 60));
};
