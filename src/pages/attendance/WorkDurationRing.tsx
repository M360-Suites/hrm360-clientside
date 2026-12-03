import { useId } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "framer-motion";
import { CheckCircle2, Coffee, Flame, Sun } from "lucide-react";

/**
 * Live work-duration ring for the employee attendance page.
 *
 * - The arc fills toward a full workday (8h by default) and changes colour
 *   from violet to fuchsia as the day goes on; overtime adds an amber inner lap.
 * - A glowing marker orbits the ring once a minute, so the clock visibly ticks.
 * - Each digit rolls when it changes.
 * - Idle and clocked-out states have their own calm look.
 * Motion is turned off for users who prefer reduced motion.
 */

type Phase = "idle" | "clocked_in" | "clocked_out";

const SIZE = 256;
const STROKE = 14;
const RADIUS = (SIZE - STROKE) / 2 - 6;
const CIRC = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

const pad = (n: number) => String(n).padStart(2, "0");

const formatShort = (ms: number) => {
  const totalMin = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

const greeting = (now: Date) => {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

/** A single digit that rolls up when it changes. */
const RollingDigit = ({ digit, still }: { digit: string; still: boolean }) => (
  <span className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden align-bottom">
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span
        key={digit}
        initial={still ? false : { y: "100%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        exit={still ? undefined : { y: "-100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        className="absolute inset-0 flex items-center justify-center"
      >
        {digit}
      </motion.span>
    </AnimatePresence>
  </span>
);

const RollingTime = ({
  hours,
  minutes,
  seconds,
  still,
}: {
  hours: string;
  minutes: string;
  seconds: string;
  still: boolean;
}) => (
  <div className="flex items-end justify-center font-bold tabular-nums text-slate-900">
    <span className="text-[2.6rem] leading-none tracking-tight">
      {hours.split("").map((d, i) => (
        <RollingDigit key={`h${i}`} digit={d} still={still} />
      ))}
      <span className="mx-0.5 text-violet-300">:</span>
      {minutes.split("").map((d, i) => (
        <RollingDigit key={`m${i}`} digit={d} still={still} />
      ))}
    </span>
    <span className="mb-1 ml-1 text-lg leading-none text-violet-500">
      {seconds.split("").map((d, i) => (
        <RollingDigit key={`s${i}`} digit={d} still={still} />
      ))}
    </span>
  </div>
);

export const WorkDurationRing = ({
  phase,
  elapsedMs,
  now,
  targetMs = 8 * 3_600_000,
  remainingLabel,
}: {
  phase: Phase;
  /** Time worked today in ms, or null if unknown. */
  elapsedMs: number | null;
  now: Date;
  targetMs?: number;
  /** Optional backend-provided "time left" text; computed when missing. */
  remainingLabel?: string | null;
}) => {
  const reduceMotion = useReducedMotion() ?? false;
  const gradientId = useId().replace(/:/g, "");

  const worked = Math.max(0, elapsedMs ?? 0);
  const progress = Math.min(1, worked / targetMs);
  const overtime = Math.max(0, worked - targetMs);
  const overtimeProgress = Math.min(1, overtime / targetMs);
  const totalSeconds = Math.floor(worked / 1000);

  const hours = pad(Math.floor(totalSeconds / 3600));
  const minutes = pad(Math.floor((totalSeconds % 3600) / 60));
  const seconds = pad(totalSeconds % 60);

  const isWorking = phase === "clocked_in";
  const isDone = phase === "clocked_out";

  const remaining =
    remainingLabel ||
    (overtime > 0
      ? `+${formatShort(overtime)} overtime`
      : `${formatShort(targetMs - worked)} to go`);

  // The orbiting marker turns once a minute. Using total seconds (not
  // seconds % 60) keeps the rotation increasing, so it never spins backwards.
  const orbitDeg = totalSeconds * 6;

  // Hour ticks around the ring (one per hour of the target day).
  const hourCount = Math.round(targetMs / 3_600_000);
  const ticks = Array.from({ length: hourCount }, (_, i) => {
    const angle = (i / hourCount) * 2 * Math.PI - Math.PI / 2;
    const inner = RADIUS - STROKE / 2 - 7;
    const outer = RADIUS - STROKE / 2 - 3;
    return {
      x1: CENTER + inner * Math.cos(angle),
      y1: CENTER + inner * Math.sin(angle),
      x2: CENTER + outer * Math.cos(angle),
      y2: CENTER + outer * Math.sin(angle),
      passed: i / hourCount <= progress && worked > 0,
    };
  });

  const ringColors = isDone
    ? ["#10b981", "#34d399"]
    : progress < 0.5
      ? ["#7c3aed", "#a855f7"]
      : ["#7c3aed", "#d946ef"];

  return (
    <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
      {/* Breathing glow while clocked in */}
      {isWorking && (
        <motion.div
          aria-hidden
          className="absolute inset-4 rounded-full bg-gradient-to-br from-violet-400/40 via-fuchsia-400/30 to-violet-300/20 blur-2xl"
          animate={
            reduceMotion
              ? undefined
              : { scale: [0.95, 1.06, 0.95], opacity: [0.55, 0.9, 0.55] }
          }
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      {isDone && (
        <div
          aria-hidden
          className="absolute inset-6 rounded-full bg-emerald-300/30 blur-2xl"
        />
      )}

      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="absolute inset-0 h-full w-full -rotate-0"
        role="img"
        aria-label={
          isWorking
            ? `Worked ${hours} hours ${minutes} minutes, ${Math.round(progress * 100)}% of the day`
            : isDone
              ? `Worked ${hours} hours ${minutes} minutes today`
              : "Not checked in yet"
        }
      >
        <defs>
          <linearGradient id={`g-${gradientId}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={ringColors[0]} />
            <stop offset="100%" stopColor={ringColors[1]} />
          </linearGradient>
          <radialGradient id={`dot-${gradientId}`}>
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="60%" stopColor={isDone ? "#34d399" : "#c084fc"} />
            <stop offset="100%" stopColor={isDone ? "#34d399" : "#c084fc"} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Track */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="white"
          stroke={phase === "idle" ? "#ede9fe" : "#f1f0fb"}
          strokeWidth={STROKE}
        />

        {/* Idle: slow rotating dashed halo */}
        {phase === "idle" && (
          <motion.circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke="#c4b5fd"
            strokeWidth={3}
            strokeDasharray="2 14"
            strokeLinecap="round"
            style={{ originX: "50%", originY: "50%" }}
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
          />
        )}

        {/* Hour ticks */}
        {phase !== "idle" &&
          ticks.map((t, i) => (
            <line
              key={i}
              {...t}
              stroke={t.passed ? (isDone ? "#34d399" : "#a78bfa") : "#e2e8f0"}
              strokeWidth={2}
              strokeLinecap="round"
            />
          ))}

        {/* Progress arc toward the full day */}
        {phase !== "idle" && (
          <motion.circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke={`url(#g-${gradientId})`}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRC}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            initial={{ strokeDashoffset: CIRC }}
            animate={{
              strokeDashoffset: CIRC * (1 - Math.max(progress, worked > 0 ? 0.004 : 0)),
            }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 1.2, ease: [0.22, 1, 0.36, 1] }
            }
          />
        )}

        {/* Overtime: amber inner lap */}
        {overtime > 0 && (
          <motion.circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS - STROKE - 4}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * (RADIUS - STROKE - 4)}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            initial={{ strokeDashoffset: 2 * Math.PI * (RADIUS - STROKE - 4) }}
            animate={{
              strokeDashoffset:
                2 * Math.PI * (RADIUS - STROKE - 4) * (1 - overtimeProgress),
            }}
            transition={{ duration: reduceMotion ? 0 : 1 }}
          />
        )}

        {/* Seconds marker orbiting the ring */}
        {isWorking && (
          <g
            style={{
              transform: `rotate(${orbitDeg}deg)`,
              transformOrigin: "50% 50%",
              transition: reduceMotion ? "none" : "transform 1s linear",
            }}
          >
            <circle cx={CENTER} cy={CENTER - RADIUS} r={11} fill={`url(#dot-${gradientId})`} />
            <circle cx={CENTER} cy={CENTER - RADIUS} r={3.5} fill="white" />
          </g>
        )}
      </svg>

      {/* Centre content */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <AnimatePresence mode="wait" initial={false}>
          {phase === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center"
            >
              <Sun size={22} className="mb-2 text-amber-400" />
              <p className="text-xs font-medium text-slate-500">{greeting(now)}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
                {pad(now.getHours())}:{pad(now.getMinutes())}
              </p>
              <p className="mt-2 text-xs font-medium text-violet-600">
                Ready when you are
              </p>
            </motion.div>
          )}

          {isWorking && (
            <motion.div
              key="working"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center"
            >
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <span className="relative flex h-2 w-2">
                  {!reduceMotion && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Working
              </div>
              <RollingTime
                hours={hours}
                minutes={minutes}
                seconds={seconds}
                still={reduceMotion}
              />
              <div
                className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  overtime > 0
                    ? "bg-amber-50 text-amber-700"
                    : "bg-violet-50 text-violet-700"
                }`}
              >
                {overtime > 0 ? <Flame size={12} /> : <Coffee size={12} />}
                {remaining}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {Math.round(progress * 100)}% of your day
              </p>
            </motion.div>
          )}

          {isDone && (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="flex flex-col items-center"
            >
              <CheckCircle2 size={24} className="mb-1 text-emerald-500" />
              <p className="text-xs font-medium text-slate-500">Done for today</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
                {elapsedMs !== null ? `${hours}:${minutes}` : "—"}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {elapsedMs !== null ? `${formatShort(worked)} worked` : "Checked out"}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
