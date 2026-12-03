import { create } from "zustand";
import api from "../api/axios";
import { getCookie } from "../utils/cookies";

export type ClockInMode = "On site" | "Hybrid";

// requireQr=false is for Remote staff, or Hybrid staff working Hybrid today:
// the backend skips the QR and location checks for them.
type QrCodeProps =
  | {
      requireQr: true;
      qrCode: string;
      location: { latitude: number; longitude: number };
      clockInMode?: ClockInMode;
    }
  | { requireQr: false; clockInMode?: ClockInMode };

interface AttendanceState {
  qrInput: string;
  location: {
    latitude: number;
    longitude: number;
  };
  setQrInput: (input: string) => void;
  setLocation?: (latitude: number, longitude: number) => void;
  dayAttendance: any[];
  weekAttendance: any[];
  weekOverview: any | null;
  todayStats: any | null;
  employeeDashboard: any | null;
  lastQrAction: "clock-in" | "clock-out" | null;
  isLoading: boolean;
  error: string | null;
  fetchDayAttendance: () => Promise<void>;
  fetchWeekOverview: () => Promise<void>;
  fetchWeekAttendance: () => Promise<void>;
  fetchTodayStats: () => Promise<void>;
  fetchEmployeeDashboard: () => Promise<void>;
  clockIn: (employeeId: string) => Promise<void>;
  clockOut: (employeeId: string) => Promise<void>;
  qrCode: any | null;
  fetchQrCode: () => Promise<void>;
  clockWithQr: (qrData: QrCodeProps) => Promise<{
    success: boolean;
    action?: "clock-in" | "clock-out";
    message: string;
  }>;
  getUserLocation: () => Promise<
    { latitude: number; longitude: number } | { error: string }
  >;
  employeeMonthlyReport: any | null;
  fetchEmployeeMonthlyReport: (
    employeeId: string,
    month?: string,
    year?: string,
  ) => Promise<void>;
  clearEmployeeMonthlyReport: () => void;
  /** The logged-in staff member's own monthly attendance (GET /attendance/user/overview). */
  myAttendance: MyAttendance | null;
  fetchMyAttendance: (userId: string, month?: number, year?: number) => Promise<void>;
}

export interface DailyAttendanceRecord {
  day: string;
  date: string; // YYYY-MM-DD
  weekday: string;
  clockInTime: string | null; // HH:MM:SS
  clockOutTime: string | null;
  timeSpent: string | null; // e.g. "00h 08m"
  status: "Present" | "Late" | "Absent" | string;
  isLate: boolean;
  lateMinutes: number;
}

export interface MyAttendance {
  employee?: { _id?: string; name?: string; workMode?: string; [key: string]: unknown };
  month: number;
  year: number;
  summary?: {
    totalWorkingDays?: number;
    totalPresent?: number;
    totalLate?: number;
    totalAbsent?: number;
    attendanceRate?: string;
    totalTimeSpent?: string;
  };
  dailyAttendance: DailyAttendanceRecord[];
}

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message?.message ||
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  fallback;

const normalizeAttendanceRecord = (record: any) => {
  const employeeObj =
    typeof record?.employee === "object"
      ? record.employee
      : typeof record?.employeeId === "object"
        ? record.employeeId
        : null;

  return {
    ...record,
    employee: employeeObj || null,
    employeeId:
      record?.employeeId ||
      employeeObj?._id ||
      employeeObj?.id ||
      record?.employee ||
      null,
    employeeName: record?.employeeName || employeeObj?.name || "Employee",
    clockIn: record?.clockIn || record?.clockInTime || "",
    clockOut: record?.clockOut || record?.clockOutTime || "",
    clockInTime: record?.clockInTime || record?.clockIn || "",
    clockOutTime: record?.clockOutTime || record?.clockOut || "",
    timeSpent:
      record?.timeSpent || record?.workDuration || record?.duration || "",
    status: record?.status || "Present",
  };
};

const normalizeEmployeeDashboard = (data: any) => {
  if (!data || typeof data !== "object") return {};

  const todayRaw =
    data?.today ||
    data?.attendanceToday ||
    data?.attendance ||
    data?.data ||
    data;

  const today =
    todayRaw && typeof todayRaw === "object"
      ? {
          ...todayRaw,
          clockIn:
            todayRaw?.clockIn ||
            todayRaw?.clockInTime ||
            todayRaw?.checkedInAt ||
            "",
          clockOut:
            todayRaw?.clockOut ||
            todayRaw?.clockOutTime ||
            todayRaw?.checkedOutAt ||
            "",
          clockInTime:
            todayRaw?.clockInTime ||
            todayRaw?.clockIn ||
            todayRaw?.checkedInAt ||
            "",
          clockOutTime:
            todayRaw?.clockOutTime ||
            todayRaw?.clockOut ||
            todayRaw?.checkedOutAt ||
            "",
          timeSpent:
            todayRaw?.timeSpent ||
            todayRaw?.workDuration ||
            todayRaw?.duration ||
            todayRaw?.hoursWorked ||
            "",
        }
      : {};

  return { ...data, today };
};

export const parseAndValidateQrPayload = (
  rawQrCode: unknown,
):
  | { valid: true; parsed: Record<string, unknown>; raw: string }
  | { valid: false; message: string } => {
  if (typeof rawQrCode !== "string" || !rawQrCode.trim()) {
    return { valid: false, message: "Please scan or paste a valid QR code." };
  }

  try {
    let raw = rawQrCode.trim();
    let parsed: unknown = JSON.parse(raw);
    // Unwrap if the QR JSON string was double-encoded
    if (typeof parsed === "string" && parsed.trim().startsWith("{")) {
      raw = parsed.trim();
      parsed = JSON.parse(raw);
    }
    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed) ||
      Object.keys(parsed as Record<string, unknown>).length === 0
    ) {
      return {
        valid: false,
        message: "Invalid QR code payload. Please scan a valid attendance QR code.",
      };
    }
    return { valid: true, parsed: parsed as Record<string, unknown>, raw };
  } catch {
    return {
      valid: false,
      message: "Invalid QR code format. Please scan a valid attendance QR code.",
    };
  }
};

const getOrgConfig = () => {
  const orgId = getCookie("orgId");
  if (!orgId) {
    throw new Error(
      "Organization ID missing. Please complete onboarding first.",
    );
  }
  return {
    headers: {
      "x-org-id": orgId,
    },
  };
};

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  qrInput: "",
  setQrInput: (input) => set({ qrInput: input }),
  location: {
    latitude: 0,
    longitude: 0,
  },
  dayAttendance: [],
  weekAttendance: [],
  weekOverview: null,
  todayStats: null,
  employeeDashboard: null,
  employeeMonthlyReport: null,
  myAttendance: null,
  lastQrAction: null,
  qrCode: null,
  isLoading: false,
  error: null,

  fetchDayAttendance: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.get("/attendance", getOrgConfig());
      let data = response.data?.data || response.data;
      if (!Array.isArray(data) && typeof data === "object") {
        data =
          data.attendance ||
          Object.values(data).find((val) => Array.isArray(val)) ||
          [];
      }
      set({
        dayAttendance: Array.isArray(data)
          ? data.map(normalizeAttendanceRecord)
          : [],
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: getErrorMessage(error, "Failed to fetch day attendance"),
        isLoading: false,
      });
    }
  },

  fetchWeekOverview: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.get("/attendance/overview", getOrgConfig());
      set({
        weekOverview: response.data.data || response.data,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: getErrorMessage(error, "Failed to fetch week overview"),
        isLoading: false,
      });
    }
  },

  fetchWeekAttendance: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.get("/attendance/week", getOrgConfig());
      const data = response.data?.data || response.data;
      const logs = Array.isArray(data)
        ? data
        : Array.isArray(data?.attendance)
          ? data.attendance
          : Array.isArray(data?.logs)
            ? data.logs
            : [];
      set({
        weekAttendance: logs.map(normalizeAttendanceRecord),
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: getErrorMessage(error, "Failed to fetch week attendance"),
        isLoading: false,
      });
    }
  },

  fetchTodayStats: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.get("/attendance/stats", getOrgConfig());
      set({
        todayStats: response.data.data || response.data,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: getErrorMessage(error, "Failed to fetch today stats"),
        isLoading: false,
      });
    }
  },

  fetchEmployeeDashboard: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.get(
        "/attendance/employee-dashboard",
        getOrgConfig(),
      );
      const data = response.data?.data || response.data;
      set({
        employeeDashboard: normalizeEmployeeDashboard(data),
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: getErrorMessage(error, "Failed to fetch employee dashboard"),
        isLoading: false,
      });
    }
  },

  fetchEmployeeMonthlyReport: async (employeeId, month, year) => {
    set({ isLoading: true, error: null, employeeMonthlyReport: null });
    try {
      const params: any = { userId: employeeId };
      if (month) params.month = month;
      if (year) params.year = year;

      const response = await api.get("/attendance/user/overview", {
        ...getOrgConfig(),
        params,
      });

      set({
        employeeMonthlyReport: response.data?.data || response.data,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: getErrorMessage(error, "Failed to fetch employee report"),
        isLoading: false,
      });
    }
  },

  clearEmployeeMonthlyReport: () => set({ employeeMonthlyReport: null }),

  fetchMyAttendance: async (userId, month, year) => {
    if (!userId) return;
    const now = new Date();
    try {
      const response = await api.get("/attendance/user/overview", {
        ...getOrgConfig(),
        params: {
          userId,
          month: month ?? now.getMonth() + 1,
          year: year ?? now.getFullYear(),
        },
      });
      const data = response.data?.data || response.data;
      set({
        myAttendance: {
          ...data,
          dailyAttendance: Array.isArray(data?.dailyAttendance)
            ? data.dailyAttendance
            : [],
        },
      });
    } catch {
      // Keep the page usable without history; the ring and scanner still work.
    }
  },

  clockIn: async (employeeId) => {
    set({ isLoading: true, error: null });
    try {
      await api.post("/attendance/manual/in", { employeeId });
      await get().fetchDayAttendance();
    } catch (error: any) {
      console.error("Clock In Error:", error.response?.data);
      set({
        error: getErrorMessage(error, "Clock in failed"),
        isLoading: false,
      });
    }
  },

  clockOut: async (employeeId) => {
    set({ isLoading: true, error: null });
    try {
      await api.post("/attendance/manual/out", { employeeId });
      await get().fetchDayAttendance();
    } catch (error: any) {
      console.error("Clock Out Error:", error.response?.data);
      set({
        error: getErrorMessage(error, "Clock out failed"),
        isLoading: false,
      });
    }
  },

  fetchQrCode: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.get("/attendance/qr-code", getOrgConfig());
      const data = response.data?.data || response.data;
      set({
        qrCode: data?.qrCodeImage || data?.qrCode || data,
        isLoading: false,
      });
    } catch (error: any) {
      set({
        error: getErrorMessage(error, "Failed to fetch QR code"),
        isLoading: false,
      });
    }
  },

  clockWithQr: async (qrData) => {
    if (!qrData.requireQr) {
      set({ isLoading: true, error: null });
      try {
        const response = await api.post(
          "/attendance/qr",
          {
            ...(qrData.clockInMode ? { clockInMode: qrData.clockInMode } : {}),
            deviceInfo: {},
          },
          getOrgConfig(),
        );
        const data = response.data?.data || response.data;
        const action = data?.action as "clock-in" | "clock-out" | undefined;
        set({ isLoading: false, error: null, lastQrAction: action || null });
        return {
          success: true,
          action,
          message: data?.message || "Attendance recorded successfully.",
        };
      } catch (error: any) {
        const message = getErrorMessage(error, "Clock in/out failed");
        set({ error: message, isLoading: false });
        return { success: false, message };
      }
    }

    const location = qrData?.location;
    if (
      !location ||
      typeof location.latitude !== "number" ||
      typeof location.longitude !== "number" ||
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude)
    ) {
      const message = "Location data is required for clocking in/out with QR.";
      set({ isLoading: false, error: message });
      return { success: false, message };
    }

    const qrValidation = parseAndValidateQrPayload(qrData?.qrCode);
    if (!qrValidation.valid) {
      set({ isLoading: false, error: qrValidation.message });
      return { success: false, message: qrValidation.message };
    }

    set({ isLoading: true, error: null });
    try {
      const response = await api.post(
        "/attendance/qr",
        {
          // Backend expects the QR payload as a string, not a parsed object.
          qrData: qrValidation.raw,
          location,
          ...(qrData.clockInMode ? { clockInMode: qrData.clockInMode } : {}),
          deviceInfo: {},
        },
        getOrgConfig(),
      );

      const data = response.data?.data || response.data;
      const action = data?.action as "clock-in" | "clock-out" | undefined;
      set({ isLoading: false, error: null, lastQrAction: action || null });
      return {
        success: true,
        action,
        message: data?.message || "Attendance recorded successfully.",
      };
    } catch (error: any) {
      const message = getErrorMessage(error, "Clock in/out with QR failed");
      set({ error: message, isLoading: false });
      return { success: false, message };
    }
  },
  getUserLocation: async () => {
    if (!navigator.geolocation) {
      return { error: "Geolocation is not supported by this browser." };
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          set({ location: coords });
          resolve(coords);
        },
        () => {
          resolve({ error: "Unable to retrieve location." });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
      );
    });
  },
}));
