import { motion } from "framer-motion";
import { LogIn, LogOut, Timer } from "lucide-react";
import type { DailyAttendanceRecord } from "../../store/useAttendanceStore";
import {
  type Verdict,
  shortClock,
  verdictLabel,
  verdictStyles,
} from "./attendanceInsights";

/** Details for one selected day: verdict badge plus in / out / worked. */
export const DayDetail = ({
  date,
  record,
  verdict,
}: {
  date: Date;
  record?: DailyAttendanceRecord;
  verdict: Verdict;
}) => {
  const style = verdictStyles[verdict.kind];
  const worked = record?.timeSpent?.replace(/\b0(\d)/g, "$1") || "—";
  return (
    <motion.div
      key={date.toDateString()}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl border border-slate-100 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">
          {date.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${style.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
          {verdictLabel(verdict)}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          { icon: LogIn, label: "In", value: shortClock(record?.clockInTime) },
          { icon: LogOut, label: "Out", value: shortClock(record?.clockOutTime) },
          { icon: Timer, label: "Worked", value: worked },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-xl bg-slate-50 px-2 py-2.5">
            <p className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500">
              <Icon size={12} />
              {label}
            </p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
              {value}
            </p>
          </div>
        ))}
      </div>
    </motion.div>
  );
};
