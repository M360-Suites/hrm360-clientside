import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Scanner } from "@yudiel/react-qr-scanner";
import {
  Clock,
  UserPlus,
  UserMinus,
  Search,
  X,
  Loader2,
  QrCode,
  ScanLine,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  FileText,
  Download,
} from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";
import {
  parseAndValidateQrPayload,
  useAttendanceStore,
} from "../../store/useAttendanceStore";

type WorkMode = "remote" | "hybrid" | "on site" | null;

// The employee's work mode can come back on the user object or the
// attendance dashboard; null means we don't know it.
type MaybeWorkMode = { workMode?: unknown } | null | undefined;
type WorkModeSource =
  | (MaybeWorkMode & {
      employee?: MaybeWorkMode;
      user?: MaybeWorkMode;
      profile?: MaybeWorkMode;
    })
  | null
  | undefined;

const resolveWorkMode = (...sources: WorkModeSource[]): WorkMode => {
  for (const source of sources) {
    const raw =
      source?.workMode ??
      source?.employee?.workMode ??
      source?.user?.workMode ??
      source?.profile?.workMode;
    if (typeof raw !== "string") continue;
    const value = raw.trim().toLowerCase().replace(/[-_]/g, " ");
    if (value === "remote") return "remote";
    if (value === "hybrid") return "hybrid";
    if (value === "on site" || value === "onsite") return "on site";
  }
  return null;
};
import { useEmployeeStore } from "../../store/useEmployeeStore";
import { WorkDurationRing } from "./WorkDurationRing";
import { WeekStrip } from "./WeekStrip";
import { MonthOverview } from "./MonthOverview";
import { inferStartMinutes, toDateKey } from "./attendanceInsights";
import { parseDurationToMs } from "./duration";
import {
  useCheckInPermissions,
  type PermissionStatus,
} from "./useCheckInPermissions";


const formatTime = (date: Date) =>
  date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const formatDate = (date: Date) =>
  date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

const formatAttendanceRate = (value: unknown) => {
  const normalized =
    typeof value === "string" ? value.replace("%", "").trim() : value;
  const rate = Number(normalized);

  if (!Number.isFinite(rate)) return "0.00%";
  return `${rate.toFixed(2)}%`;
};

const normalizeTimeValue = (value?: string) => {
  if (!value) return "";
  const trimmed = String(value).trim();
  if (!trimmed) return "";
  return trimmed;
};

const parseClockTimeToDate = (timeValue?: string) => {
  const normalized = normalizeTimeValue(timeValue);
  if (!normalized) return null;

  if (normalized.includes("T")) {
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const [h, m, s] = normalized.split(":").map(Number);
  if ([h, m, s].some((n) => Number.isNaN(n))) return null;

  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    h,
    m,
    s || 0,
  );
};

const Attendance = () => {
  const {
    dayAttendance,
    todayStats,
    employeeDashboard,
    fetchDayAttendance,
    fetchWeekAttendance,
    fetchTodayStats,
    fetchEmployeeDashboard,
    clockIn,
    clockOut,
    qrCode,
    lastQrAction,
    isLoading,
    fetchQrCode,
    clockWithQr,
    getUserLocation,
    location,
    setQrInput,
    qrInput,
    myAttendance,
    fetchMyAttendance,
  } = useAttendanceStore();

  const { employees, fetchEmployees } = useEmployeeStore();
  const { user, isAdmin } = useAuthStore();
  const myUserId: string = user?._id || user?.id || "";
  const workMode = useMemo(
    () => resolveWorkMode(myAttendance?.employee, user, employeeDashboard),
    [myAttendance, user, employeeDashboard],
  );
  const myRecords = useMemo(
    () => myAttendance?.dailyAttendance ?? [],
    [myAttendance],
  );
  const startMinutes = useMemo(() => inferStartMinutes(myRecords), [myRecords]);
  const navigate = useNavigate();

  const [time, setTime] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [showQrModal, setShowQrModal] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [selectedEmployeeForReport, setSelectedEmployeeForReport] = useState<any | null>(null);
  const [scanMessage, setScanMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [attendancePhase, setAttendancePhase] = useState<
    "idle" | "clocked_in" | "clocked_out"
  >("idle");
  const [localClockInAt, setLocalClockInAt] = useState<Date | null>(null);
  const fetchedOnce = useRef(false);
  const dateKey = new Date();
  const localDateKey = `${dateKey.getFullYear()}-${String(
    dateKey.getMonth() + 1,
  ).padStart(2, "0")}-${String(dateKey.getDate()).padStart(2, "0")}`;
  const userId = user?._id || user?.id || "default";
  const todayKey = `attendance:${userId}:${localDateKey}`;

  useEffect(() => {
    if (fetchedOnce.current) return;
    fetchedOnce.current = true;

    if (isAdmin) {
      fetchTodayStats();
      fetchEmployees();
      fetchDayAttendance();
      fetchWeekAttendance();
    } else {
      fetchEmployeeDashboard();
      getUserLocation();
    }
  }, [
    isAdmin,
    fetchEmployees,
    fetchTodayStats,
    fetchDayAttendance,
    fetchWeekAttendance,
    fetchEmployeeDashboard,
    getUserLocation,
  ]);

  // Staff: load this month's day-by-day attendance (early / late / absent).
  useEffect(() => {
    if (!isAdmin && myUserId) void fetchMyAttendance(myUserId);
  }, [isAdmin, myUserId, fetchMyAttendance]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Today's record from the monthly report is the most reliable source for
  // clock-in/out; the dashboard endpoint doesn't include today's attendance.
  const todayRecord = myRecords.find((r) => r.date === toDateKey(time));
  const employeeToday = todayRecord?.clockInTime
    ? {
        clockIn: todayRecord.clockInTime,
        clockInTime: todayRecord.clockInTime,
        clockOut: todayRecord.clockOutTime || "",
        clockOutTime: todayRecord.clockOutTime || "",
        timeSpent: todayRecord.timeSpent || "",
        status: todayRecord.status,
      }
    : employeeDashboard?.today || todayStats;
  const clockInTimeValue =
    employeeToday?.clockIn ||
    employeeToday?.clockInTime ||
    employeeToday?.checkedInAt ||
    employeeToday?.clockedIn;
  const clockOutTimeValue =
    employeeToday?.clockOut ||
    employeeToday?.clockOutTime ||
    employeeToday?.checkedOutAt ||
    employeeToday?.clockedOut;

  const hasClockedIn = Boolean(
    clockInTimeValue || employeeToday?.status === "Present",
  );

  const hasClockedOut = Boolean(clockOutTimeValue || employeeToday?.checkedOut);
  const effectiveHasClockedIn =
    attendancePhase === "clocked_in" || attendancePhase === "clocked_out";
  const effectiveHasClockedOut = attendancePhase === "clocked_out";

  const baseWorkDuration =
    employeeToday?.workDuration ||
    employeeToday?.timeSpent ||
    employeeToday?.duration ||
    employeeToday?.hoursWorked ||
    "00:00:00";
  const liveClockInDate = parseClockTimeToDate(clockInTimeValue);

  const remainingTime =
    employeeToday?.remainingTime || employeeToday?.timeLeft || null;

  // Worked time in ms for the duration ring.
  const workedMs: number | null =
    attendancePhase === "clocked_in" && localClockInAt
      ? time.getTime() - localClockInAt.getTime()
      : effectiveHasClockedIn && !effectiveHasClockedOut && liveClockInDate
        ? time.getTime() - liveClockInDate.getTime()
        : parseDurationToMs(baseWorkDuration);

  const checkedInTime =
    clockInTimeValue ||
    employeeToday?.checkedInAt ||
    (localClockInAt
      ? localClockInAt.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      : "") ||
    "09:00:00";

  // 1. Initial check from local storage as quick optimistic state
  useEffect(() => {
    const persistedRaw = localStorage.getItem(todayKey);
    if (persistedRaw) {
      try {
        const persisted = JSON.parse(persistedRaw);
        if (persisted?.phase === "clocked_in") {
          setAttendancePhase("clocked_in");
          const parsed = parseClockTimeToDate(persisted?.clockInTime);
          if (parsed) setLocalClockInAt(parsed);
          return;
        }
        if (persisted?.phase === "clocked_out") {
          setAttendancePhase("clocked_out");
          const parsed = parseClockTimeToDate(persisted?.clockInTime);
          if (parsed) setLocalClockInAt(parsed);
          return;
        }
      } catch {
        // ignore malformed local state
      }
    }
  }, [todayKey]);

  // 2. Authoritative sync from backend response (cross-device: desktop <-> mobile)
  useEffect(() => {
    if (hasClockedOut) {
      setAttendancePhase("clocked_out");
      const parsed = parseClockTimeToDate(clockInTimeValue);
      if (parsed) setLocalClockInAt(parsed);
      localStorage.setItem(
        todayKey,
        JSON.stringify({
          phase: "clocked_out",
          clockInTime: clockInTimeValue || "",
        }),
      );
    } else if (hasClockedIn) {
      setAttendancePhase("clocked_in");
      const parsed = parseClockTimeToDate(clockInTimeValue);
      if (parsed) setLocalClockInAt(parsed);
      localStorage.setItem(
        todayKey,
        JSON.stringify({
          phase: "clocked_in",
          clockInTime: clockInTimeValue || "",
        }),
      );
    }
  }, [hasClockedIn, hasClockedOut, clockInTimeValue, todayKey]);

  const filteredEmployees = useMemo(() => {
    return employees.filter(
      (emp: any) =>
        emp.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.role?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.email?.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [employees, searchQuery]);

  const handleClockIn = async (employeeId: string) => {
    await clockIn(employeeId);
    await fetchTodayStats();
  };

  const handleClockOut = async (employeeId: string) => {
    await clockOut(employeeId);
    await fetchTodayStats();
  };

  const handleQrSubmit = useCallback(
    async (
      payload?:
        | {
            qrCode: string;
            location: { latitude: number | null; longitude: number | null } | null;
          }
        | { noQr: true; clockInMode?: "Hybrid" },
    ) => {
      let result: Awaited<ReturnType<typeof clockWithQr>>;

      if (payload && "noQr" in payload) {
        // Remote staff, or Hybrid staff working Hybrid today: no QR / location.
        setScanMessage("");
        result = await clockWithQr({
          requireQr: false,
          clockInMode: payload.clockInMode,
        });
      } else {
        const qrData = payload ?? { qrCode: qrInput, location: location ?? null };

        const isValidLocation = (
          loc: { latitude: number | null; longitude: number | null } | null | undefined,
        ): loc is { latitude: number; longitude: number } =>
          !!loc &&
          typeof loc.latitude === "number" &&
          typeof loc.longitude === "number" &&
          Number.isFinite(loc.latitude) &&
          Number.isFinite(loc.longitude);

        let currentLocation = isValidLocation(qrData.location)
          ? qrData.location
          : null;

        // Location is read when the page opens; if that failed or was denied,
        // try again now instead of failing every scan.
        if (!currentLocation) {
          const fresh = await getUserLocation();
          if ("error" in fresh) {
            setScanMessage(
              "Location data is required for on-site attendance. Please allow location access and try again.",
            );
            return;
          }
          currentLocation = fresh;
        }

        const qrValidation = parseAndValidateQrPayload(qrData.qrCode);
        if (!qrValidation.valid) {
          setScanMessage(qrValidation.message);
          return;
        }

        result = await clockWithQr({
          requireQr: true,
          qrCode: qrData.qrCode.trim(),
          location: currentLocation,
          // Hybrid staff must say which mode they're in today; the backend
          // ignores this for other work modes.
          clockInMode: workMode === "remote" ? undefined : "On site",
        });
      }

      if (result.success) {
        const action = result.action || lastQrAction;

        setShowScanModal(false);
        setQrInput("");
        setScanMessage("");
        await fetchEmployeeDashboard();
        if (myUserId) void fetchMyAttendance(myUserId);

        // Use backend action source of truth from POST /attendance/qr response.
        if (action === "clock-in") {
          const nowTime = new Date();
          setAttendancePhase("clocked_in");
          setLocalClockInAt(nowTime);
          localStorage.setItem(
            todayKey,
            JSON.stringify({
              phase: "clocked_in",
              clockInTime: nowTime.toTimeString().slice(0, 8),
            }),
          );
          setSuccessMessage("Clock-in recorded successfully.");
          navigate("/task-manager");
          return;
        } else if (action === "clock-out") {
          setAttendancePhase("clocked_out");
          localStorage.setItem(
            todayKey,
            JSON.stringify({
              phase: "clocked_out",
              clockInTime: localClockInAt
                ? localClockInAt.toTimeString().slice(0, 8)
                : "",
            }),
          );
          setSuccessMessage("Clock-out recorded successfully.");
        } else {
          // Fallback toggle if action is unexpectedly missing.
          if (attendancePhase === "clocked_in") {
            setAttendancePhase("clocked_out");
            setSuccessMessage("Clock-out recorded successfully.");
          } else {
            const nowTime = new Date();
            setAttendancePhase("clocked_in");
            setLocalClockInAt(nowTime);
            setSuccessMessage("Clock-in recorded successfully.");
          navigate("/task-manager");
          return;
          }
        }
        setTimeout(() => setSuccessMessage(""), 3500);
      } else {
        setScanMessage(result.message);
      }
    },
    [
      qrInput,
      location,
      workMode,
      getUserLocation,
      clockWithQr,
      fetchEmployeeDashboard,
      fetchMyAttendance,
      myUserId,
      attendancePhase,
      lastQrAction,
      localClockInAt,
      todayKey,
      navigate,
    ],
  );

  if (!isAdmin) {
    return (
      <div className="w-full max-w-5xl mx-auto pb-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#4A1D96]">Time Tracking</p>
            <h2 className="text-2xl font-semibold text-gray-900">Attendance</h2>
            <p className="mt-1 text-sm text-gray-500">
              Scan your workplace QR code to check in or out.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700">
            <CalendarDays size={16} className="text-[#4A1D96]" />
            {time.toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </div>
        </div>

        <WeekStrip
          now={time}
          phase={attendancePhase}
          records={myRecords}
          startMinutes={startMinutes}
        />

        <div className="rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:rounded-[2rem] sm:p-6">
          <div className="flex flex-col items-center justify-center py-6 sm:py-8">
            <WorkDurationRing
              phase={attendancePhase}
              elapsedMs={workedMs}
              now={time}
              remainingLabel={remainingTime}
            />

            <button
              onClick={() => {
                if (workMode === "remote") {
                  void handleQrSubmit({ noQr: true });
                } else {
                  setShowScanModal(true);
                }
              }}
              disabled={isLoading || attendancePhase === "clocked_out"}
              className={`mt-8 inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl px-5 py-4 text-sm font-semibold text-white transition disabled:opacity-70 ${
                effectiveHasClockedIn && !effectiveHasClockedOut
                  ? "bg-rose-500 hover:bg-rose-600"
                  : "bg-violet-600 hover:bg-violet-700"
              }`}
            >
              {isLoading ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <ScanLine size={18} />
              )}
              {attendancePhase === "clocked_out"
                ? "Attendance complete"
                : workMode === "remote"
                  ? attendancePhase === "clocked_in"
                    ? "Check out"
                    : "Check in"
                  : attendancePhase === "clocked_in"
                    ? "Scan QR to check out"
                    : "Scan QR to check in"}
            </button>
            {scanMessage && !showScanModal && (
              <div className="mt-4 flex w-full items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{scanMessage}</span>
              </div>
            )}

            {effectiveHasClockedIn && (
              <div className="mt-6 w-full rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                Checked in: {checkedInTime}
              </div>
            )}
            {attendancePhase === "clocked_out" && (
              <div className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-medium text-slate-700">
                Checked-out
              </div>
            )}
            {successMessage && (
              <div className="mt-4 flex w-full items-start gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* {error && (
              <div className="mt-4 flex w-full items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )} */}
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-slate-900">Legend</p>
              <Clock size={14} className="text-slate-400" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 sm:grid-cols-3">
              {[
                ["bg-sky-500", "Early"],
                ["bg-emerald-500", "On time"],
                ["bg-amber-500", "Late"],
                ["bg-rose-400", "Absent"],
                ["bg-slate-200", "Weekend"],
              ].map(([color, label]) => (
                <div key={label} className="flex items-center gap-2">
                  <span className={`h-2 w-7 rounded-full ${color}`} />
                  {label}
                </div>
              ))}
            </div>
            {location &&
              // ensure latitude/longitude are numbers before calling toFixed
              typeof location.latitude === "number" &&
              typeof location.longitude === "number" && (
                <div className="mt-4 flex items-center gap-2 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                  <span className="text-xs font-medium">Location:</span>
                  <div>{`latitude: ${location.latitude}, longitude: ${location.longitude}`}</div>
                </div>
              )}
          </div>
        </div>

        {myAttendance && (
          <MonthOverview
            data={myAttendance}
            now={time}
            startMinutes={startMinutes}
          />
        )}

        {showScanModal && (
          <ScanQrModal
            isLoading={isLoading}
            scanMessage={scanMessage}
            setScanMessage={setScanMessage}
            onClose={() => {
              setShowScanModal(false);
              setQrInput("");
              setScanMessage("");
            }}
            onSubmit={(value) => {
              handleQrSubmit(value);
            }}
            hybridLabel={
              // Shown for Hybrid staff, and when the work mode is unknown.
              workMode === "on site"
                ? undefined
                : attendancePhase === "clocked_in"
                  ? "Working hybrid today? Check out without QR"
                  : "Working hybrid today? Check in without QR"
            }
            onHybridSubmit={() => {
              handleQrSubmit({ noQr: true, clockInMode: "Hybrid" });
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#4A1D96]">Time Tracking</p>
          <h2 className="text-2xl font-semibold text-gray-900">Attendance Tracking</h2>
          <p className="mt-1 text-sm text-gray-500">
            Generate today’s QR code and monitor employee attendance.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl bg-[#4A1D96] px-5 py-3 text-sm font-semibold text-white">
          <Clock size={17} />
          {formatTime(time)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Present Today"
          value={todayStats?.present || 0}
          tone="indigo"
        />
        <StatCard
          label="Late Arrivals"
          value={todayStats?.late || 0}
          tone="amber"
        />
        <StatCard
          label="Absent Today"
          value={todayStats?.absent || 0}
          tone="rose"
        />
        <StatCard
          label="Attendance Rate"
          value={formatAttendanceRate(todayStats?.rate || "0%")}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                <div>
                  <h3 className="font-bold text-gray-900">Manage Attendance</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Admins can manually correct attendance when needed.
                  </p>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                  <span className="hidden sm:inline-block text-xs text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full font-semibold">
                    {employees.length} Employees
                  </span>

                  <button
                    onClick={() => {
                      fetchQrCode();
                      setShowQrModal(true);
                    }}
                    className="flex items-center justify-center gap-1.5 text-xs bg-[#4A1D96] text-white px-3 py-2 rounded-full font-medium hover:bg-indigo-700 transition-colors shadow-sm"
                  >
                    <QrCode size={14} />
                    Show Today&apos;s QR
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  size={16}
                />
                <input
                  type="text"
                  placeholder="Search employee..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#4A1D96]/20 focus:border-[#4A1D96] text-sm"
                />
              </div>
            </div>

            <div className="ios-scroll overflow-x-auto max-h-125 overflow-y-auto">
              <table className="w-full min-w-125 text-left text-xs text-gray-600 whitespace-nowrap relative">
                <thead className="bg-gray-50/50 text-gray-800 font-medium border-b border-gray-100 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Manual Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-50">
                  {filteredEmployees.map((emp: any) => {
                    const employeeId = emp._id || emp.id;
                    const isClockedIn = dayAttendance.some(
                      (record: any) =>
                        (record.employeeId === employeeId ||
                          record.employeeId?._id === employeeId ||
                          record.employee?._id === employeeId) &&
                        !record.clockOut &&
                        !record.clockOutTime,
                    );

                    return (
                      <tr
                        key={employeeId}
                        className="hover:bg-gray-50/40 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-[#4A1D96] font-bold text-[10px]">
                              {emp.name?.charAt(0) || "E"}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900 text-xs">
                                {emp.name}
                              </p>
                              <p className="text-[10px] text-gray-400">
                                {emp.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-[11px] font-medium text-gray-500">
                          {emp.role || "Employee"}
                        </td>

                        <td className="px-4 py-3 text-right flex justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedEmployeeForReport(emp)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded text-[10px] font-bold transition-colors"
                          >
                            <FileText size={12} />
                            Report
                          </button>
                          {isClockedIn ? (
                            <button
                              onClick={() => handleClockOut(employeeId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded text-[10px] font-bold transition-colors"
                            >
                              <UserMinus size={12} />
                              Clock Out
                            </button>
                          ) : (
                            <button
                              onClick={() => handleClockIn(employeeId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded text-[10px] font-bold transition-colors"
                            >
                              <UserPlus size={12} />
                              Clock In
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {filteredEmployees.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-6 py-10 text-center text-gray-400 text-xs italic"
                      >
                        No employees found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <h3 className="font-bold text-gray-900">Today’s Logs</h3>
              <p className="mt-1 text-xs text-gray-500">{formatDate(time)}</p>
            </div>

            <div className="p-4 space-y-4 max-h-125 overflow-y-auto">
              {dayAttendance.length > 0 ? (
                dayAttendance.map((record: any, idx: number) => (
                  <div
                    key={record.id || record._id || idx}
                    className="flex gap-3 p-3 rounded-xl bg-gray-50/50 border border-gray-100"
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        record.clockOut
                          ? "bg-rose-100 text-rose-600"
                          : "bg-emerald-100 text-emerald-600"
                      }`}
                    >
                      <Clock size={14} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-gray-900 truncate">
                        {record.employeeName ||
                          record.employee?.name ||
                          record.employeeId?.name ||
                          "Employee"}
                      </p>
                      <p className="text-[10px] text-gray-500">
                        {record.clockOut || record.clockOutTime
                          ? `Out: ${record.clockOut || record.clockOutTime}`
                          : `In: ${record.clockIn || record.clockInTime || "-"}`}
                      </p>
                    </div>

                    <div className="ml-auto">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          record.status === "Present"
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        {record.status || "Present"}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-gray-400 text-xs italic">
                  No activity logs yet today.
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {showQrModal && (
        <AdminQrModal
          qrCode={qrCode}
          isLoading={isLoading}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {selectedEmployeeForReport && (
        <MonthlyReportModal 
          employee={selectedEmployeeForReport} 
          onClose={() => setSelectedEmployeeForReport(null)} 
        />
      )}
    </div>
  );
};

const StatCard = ({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone: "indigo" | "amber" | "rose" | "emerald";
}) => {
  const tones = {
    indigo: "text-indigo-500 shadow-indigo-500/5",
    amber: "text-amber-500 shadow-amber-500/5",
    rose: "text-rose-500 shadow-rose-500/5",
    emerald: "text-emerald-500 shadow-emerald-500/5",
  };

  return (
    <div
      className={`bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-sm ${tones[tone]}`}
    >
      <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1 sm:mb-2">
        {label}
      </p>
      <h3 className="text-2xl sm:text-3xl font-bold text-gray-900">{value}</h3>
    </div>
  );
};

const AdminQrModal = ({
  qrCode,
  isLoading,
  onClose,
}: {
  qrCode: any;
  isLoading: boolean;
  onClose: () => void;
}) => {
  const handleDownloadQr = async () => {
    try {
      if (typeof qrCode !== "string") return;

      const filename = `attendance-qr-${new Date()
        .toISOString()
        .slice(0, 10)}.png`;

      if (qrCode.startsWith("data:image")) {
        const link = document.createElement("a");
        link.href = qrCode;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }

      if (qrCode.startsWith("http")) {
        const response = await fetch(qrCode);
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(objectUrl);
      }
    } catch (error) {
      console.error("Failed to download QR code:", error);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="mobile-safe-bottom bg-white rounded-t-3xl shadow-2xl w-full max-w-sm p-6 relative sm:rounded-3xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X size={20} />
        </button>

        <h3 className="text-xl font-bold text-gray-900 mb-2">
          Today&apos;s QR Code
        </h3>
        <p className="text-sm text-gray-500 mb-6">
          Display this for employees to scan. Do not share it outside your
          workplace.
        </p>

        <div className="flex flex-col items-center justify-center bg-gray-50 rounded-2xl p-8 border border-gray-100 min-h-62.5">
          {isLoading && !qrCode ? (
            <Loader2 className="animate-spin text-[#4A1D96]" size={32} />
          ) : qrCode ? (
            <div className="text-center w-full">
              <div className="w-48 h-48 bg-white p-2 border border-gray-200 rounded-xl shadow-sm mb-4 mx-auto flex items-center justify-center overflow-hidden">
                {typeof qrCode === "string" &&
                (qrCode.startsWith("http") ||
                  qrCode.startsWith("data:image")) ? (
                  <img
                    src={qrCode}
                    alt="Today's QR"
                    className="max-w-full max-h-full"
                  />
                ) : (
                  <div className="text-[10px] break-all text-gray-600 p-2 font-mono bg-gray-50 rounded w-full h-full overflow-auto">
                    {typeof qrCode === "object"
                      ? JSON.stringify(qrCode)
                      : qrCode}
                  </div>
                )}
              </div>

              <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">
                Unique Daily Code
              </p>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="mt-4 inline-flex items-center justify-center rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Download QR
              </button>
            </div>
          ) : (
            <p className="text-sm text-rose-500 font-medium">
              Failed to load QR code.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

const permissionHelp = () => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return "On iPhone: open Settings › Safari (or your browser) › Camera and Location, choose Allow, then come back and tap Try again.";
  }
  if (/Android/i.test(ua)) {
    return "On Android: tap the icon left of the address bar › Permissions, allow Camera and Location, then tap Try again. Also make sure Location is on in your phone's quick settings.";
  }
  return "Click the icon left of the address bar › Site settings, set Camera and Location to Allow, then tap Try again.";
};

const PermissionRow = ({
  label,
  status,
  detail,
}: {
  label: string;
  status: PermissionStatus;
  detail: string;
}) => (
  <div className="flex items-start gap-3 rounded-2xl bg-white/5 px-3 py-2.5">
    <span className="mt-0.5">
      {status === "checking" ? (
        <Loader2 size={16} className="animate-spin text-white/70" />
      ) : status === "granted" ? (
        <CheckCircle2 size={16} className="text-emerald-400" />
      ) : (
        <AlertCircle size={16} className="text-rose-400" />
      )}
    </span>
    <div className="min-w-0">
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xs text-white/60">
        {status === "checking"
          ? "Checking…"
          : status === "granted"
            ? "Allowed"
            : detail}
      </p>
    </div>
  </div>
);

const PermissionGate = ({
  permissions,
}: {
  permissions: ReturnType<typeof useCheckInPermissions>;
}) => {
  const checking =
    permissions.camera === "checking" || permissions.location === "checking";
  const blocked =
    permissions.camera === "denied" || permissions.location === "denied";
  return (
    <div className="flex h-full flex-col justify-center gap-2 p-4 text-white">
      <PermissionRow
        label="Camera"
        status={permissions.camera}
        detail={permissions.cameraDetail}
      />
      <PermissionRow
        label="Location"
        status={permissions.location}
        detail={permissions.locationDetail}
      />
      {!checking && (
        <>
          {blocked && (
            <p className="px-1 text-[11px] leading-4 text-white/60">
              {permissionHelp()}
            </p>
          )}
          <button
            type="button"
            onClick={permissions.recheck}
            className="mt-1 rounded-2xl bg-violet-600 px-4 py-2.5 text-sm font-semibold hover:bg-violet-700"
          >
            {blocked ? "Try again" : "Allow access"}
          </button>
        </>
      )}
    </div>
  );
};

const ScanQrModal = ({
  isLoading,
  scanMessage,
  setScanMessage,
  onClose,
  onSubmit,
  hybridLabel,
  onHybridSubmit,
}: {
  hybridLabel?: string;
  onHybridSubmit?: () => void;
  isLoading: boolean;
  scanMessage: string;
  setScanMessage: (value: string) => void;
  onClose: () => void;
  onSubmit: (value: {
    qrCode: string;
    location: { latitude: number; longitude: number } | null;
  }) => void;
}) => {
  const permissions = useCheckInPermissions(true);
  const { coords: freshLocation } = permissions;
  const [cameraError, setCameraError] = useState("");

  // Keep the store's location in step with the fresh fix taken for this scan.
  useEffect(() => {
    if (freshLocation) useAttendanceStore.setState({ location: freshLocation });
  }, [freshLocation]);
  const lastScannedRef = useRef<{ value: string; at: number }>({
    value: "",
    at: 0,
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center">
      <div className="relative h-[80vh] w-full max-w-md overflow-hidden bg-black text-white sm:rounded-[2rem]">
        <button
          onClick={() => {
            onClose();
          }}
          className="absolute right-4 top-4 z-30 rounded-full border border-white/30 p-1 text-white"
        >
          <X size={18} />
        </button>

        <div className="relative z-10 p-6">
          <h3 className="text-lg font-semibold">Scan QR Code</h3>
          <p className="mt-1 text-sm text-white/70">
            Point your camera at the admin attendance QR code.
          </p>
        </div>

        <div className="relative z-10 mt-2 flex justify-center px-4 sm:mt-4 sm:px-6">
          <div className="relative h-[42vh] min-h-72 w-full overflow-hidden rounded-3xl bg-slate-900">
            {!permissions.ready ? (
              <PermissionGate permissions={permissions} />
            ) : (
            <Scanner
              onScan={(codes) => {
                if (isLoading) return;
                const rawValue = codes[0]?.rawValue?.trim();
                if (!rawValue) return;

                const now = Date.now();
                if (
                  lastScannedRef.current.value === rawValue &&
                  now - lastScannedRef.current.at < 3000
                ) {
                  return;
                }
                lastScannedRef.current = { value: rawValue, at: now };

                setScanMessage("");
                // Always send the fresh location taken when the scanner opened.
                onSubmit({ qrCode: rawValue, location: freshLocation });
              }}
              onError={(err) => {
                setCameraError(
                  err.message || "Camera access failed. Please try again.",
                );
              }}
              formats={["qr_code"]}
            />
            )}
          </div>
        </div>

        <div className="mobile-safe-bottom absolute bottom-0 left-0 right-0 z-20 rounded-t-3xl bg-white p-5 text-slate-900">
          {cameraError ? (
            <div className="mb-3 flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-xs text-rose-600">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{cameraError}</span>
            </div>
          ) : (
            <div className="mb-3 flex items-center gap-2 rounded-2xl bg-violet-50 px-4 py-3 text-xs text-violet-700">
              <ScanLine size={16} />
              {permissions.ready
                ? "Camera scanner active. Hold the QR code inside the frame."
                : "Camera and location are required to check in on site."}
            </div>
          )}
          {permissions.ready &&
            permissions.accuracy !== null &&
            permissions.accuracy > 100 && (
              <div className="mb-3 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-700">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>
                  Your location is only accurate to about{" "}
                  {Math.round(permissions.accuracy)} m, so the office check may
                  fail. Turn on GPS / precise location, then{" "}
                  <button
                    type="button"
                    onClick={permissions.recheck}
                    className="font-semibold underline"
                  >
                    refresh location
                  </button>
                  .
                </span>
              </div>
            )}

          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-2 text-sm font-medium text-violet-700">
              <Loader2 className="animate-spin" size={16} />
              Verifying attendance…
            </div>
          )}

          {scanMessage && (
            <p className="mt-2 flex items-start gap-2 text-xs text-rose-600">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              {scanMessage}
            </p>
          )}

          {hybridLabel && onHybridSubmit && (
            <button
              type="button"
              onClick={onHybridSubmit}
              disabled={isLoading}
              className="mt-3 w-full rounded-2xl border border-violet-200 px-4 py-3 text-sm font-semibold text-violet-700 transition hover:bg-violet-50 disabled:opacity-70"
            >
              {hybridLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const exportToCSV = (data: any, employeeName: string, month: string, year: string) => {
  if (!data) return;

  const logs = data.dailyAttendance || data.logs || data.attendance || [];
  const summary = data.summary || {};
  
  // Headers
  let csvContent = "data:text/csv;charset=utf-8,";
  csvContent += "Date,Clock In,Clock Out,Status,Time Spent\n";

  // Rows
  logs.forEach((log: any) => {
    const row = [
      log.date || "-",
      log.clockIn || log.clockInTime || "-",
      log.clockOut || log.clockOutTime || "-",
      log.status || "-",
      log.timeSpent || log.workDuration || "-"
    ].map(v => `"${v}"`).join(",");
    csvContent += row + "\n";
  });

  // Summary at the bottom
  csvContent += "\nSummary\n";
  csvContent += `Present,${summary.totalPresent || data.present || 0}\n`;
  csvContent += `Absent,${summary.totalAbsent || data.absent || 0}\n`;
  csvContent += `Late,${summary.totalLate || data.late || 0}\n`;

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `attendance_report_${employeeName.replace(/\s+/g, '_')}_${month}_${year}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const MonthlyReportModal = ({ employee, onClose }: { employee: any, onClose: () => void }) => {
  const { employeeMonthlyReport, fetchEmployeeMonthlyReport, clearEmployeeMonthlyReport, isLoading } = useAttendanceStore();
  const [month, setMonth] = useState((new Date().getMonth() + 1).toString());
  const [year, setYear] = useState(new Date().getFullYear().toString());

  useEffect(() => {
    if (employee) {
      const empId = employee._id || employee.id;
      fetchEmployeeMonthlyReport(empId, month, year);
    }
  }, [employee, month, year, fetchEmployeeMonthlyReport]);

  useEffect(() => {
    return () => clearEmployeeMonthlyReport();
  }, [clearEmployeeMonthlyReport]);

  const handleExport = () => {
    if (employeeMonthlyReport) {
      const monthName = new Date(Number(year), Number(month) - 1).toLocaleString('default', { month: 'long' });
      exportToCSV(employeeMonthlyReport, employee.name || "Employee", monthName, year);
    }
  };

  const logs = employeeMonthlyReport?.dailyAttendance || employeeMonthlyReport?.logs || employeeMonthlyReport?.attendance || [];
  const summary = employeeMonthlyReport?.summary || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-[2rem] bg-white p-6 sm:p-8 shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900">{employee.name}&apos;s Report</h3>
            <p className="text-sm text-slate-500">Monthly attendance overview</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 mb-6">
          <select 
            value={month} 
            onChange={(e) => setMonth(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-900 text-sm rounded-xl focus:ring-[#4A1D96] focus:border-[#4A1D96] p-2.5 outline-none"
          >
            {Array.from({length: 12}, (_, i) => i + 1).map(m => (
              <option key={m} value={m}>{new Date(2000, m - 1).toLocaleString('default', { month: 'long' })}</option>
            ))}
          </select>
          <select 
            value={year} 
            onChange={(e) => setYear(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-900 text-sm rounded-xl focus:ring-[#4A1D96] focus:border-[#4A1D96] p-2.5 outline-none"
          >
            {[0, 1, 2].map(offset => (
              <option key={offset} value={new Date().getFullYear() - offset}>{new Date().getFullYear() - offset}</option>
            ))}
          </select>
          
          <button
            onClick={handleExport}
            disabled={!employeeMonthlyReport || isLoading}
            className="ml-auto inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-xl text-sm font-bold transition-colors disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-[#4A1D96]" size={32} />
          </div>
        ) : !employeeMonthlyReport ? (
          <div className="flex-1 flex items-center justify-center py-12 text-slate-500 text-sm">
            Failed to load report.
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto ios-scroll space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 text-center">
                <p className="text-xs text-indigo-600 font-semibold mb-1">Present</p>
                <p className="text-2xl font-bold text-indigo-900">{summary.totalPresent || employeeMonthlyReport.present || 0}</p>
              </div>
              <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 text-center">
                <p className="text-xs text-amber-600 font-semibold mb-1">Late</p>
                <p className="text-2xl font-bold text-amber-900">{summary.totalLate || employeeMonthlyReport.late || 0}</p>
              </div>
              <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 text-center">
                <p className="text-xs text-rose-600 font-semibold mb-1">Absent</p>
                <p className="text-2xl font-bold text-rose-900">{summary.totalAbsent || employeeMonthlyReport.absent || 0}</p>
              </div>
            </div>

            {logs.length > 0 ? (
              <div className="border border-slate-100 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 font-medium">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">In</th>
                      <th className="px-4 py-3">Out</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {logs.map((log: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-medium text-slate-900">{log.date || "-"}</td>
                        <td className="px-4 py-3">{log.clockIn || log.clockInTime || "-"}</td>
                        <td className="px-4 py-3">{log.clockOut || log.clockOutTime || "-"}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={`text-[10px] font-bold px-2 py-1 rounded-md ${
                            log.status?.toLowerCase() === "present" ? "bg-emerald-50 text-emerald-600" :
                            log.status?.toLowerCase() === "late" ? "bg-amber-50 text-amber-600" :
                            "bg-rose-50 text-rose-600"
                          }`}>
                            {log.status || "Absent"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-500 text-sm border border-dashed border-slate-200 rounded-2xl">
                No attendance logs found for this month.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Attendance;
