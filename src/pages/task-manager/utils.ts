export type TaskStatus = "Pending" | "In progress" | "Completed";
export type ColumnKey = "pending" | "inProgress" | "completed";
export type ViewMode = "board" | "list";
export type DueFilter = "all" | "overdue" | "today" | "upcoming";
export type SortField = "manual" | "dueDate" | "title" | "status";

export const COLUMNS: {
  key: ColumnKey;
  status: TaskStatus;
  title: string;
  description: string;
}[] = [
  {
    key: "pending",
    status: "Pending",
    title: "Pending",
    description: "Queued & ready to start",
  },
  {
    key: "inProgress",
    status: "In progress",
    title: "In Progress",
    description: "Actively being worked on",
  },
  {
    key: "completed",
    status: "Completed",
    title: "Completed",
    description: "Finished & verified",
  },
];

export const COLUMN_THEMES: Record<
  ColumnKey,
  {
    topBorder: string;
    leftBorder: string;
    columnBg: string;
    columnBorder: string;
    headerBg: string;
    badgeBg: string;
    iconBg: string;
    pillBg: string;
    dotColor: string;
    quickAddBtn: string;
  }
> = {
  pending: {
    topBorder: "border-t-4 border-t-indigo-500",
    leftBorder: "border-l-4 border-l-indigo-500",
    columnBg: "bg-indigo-50/40 dark:bg-indigo-950/15",
    columnBorder: "border-indigo-200/75 dark:border-indigo-900/50",
    headerBg: "bg-indigo-100/60 dark:bg-indigo-950/40",
    badgeBg:
      "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/60 dark:text-indigo-200 dark:border-indigo-800",
    iconBg: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    pillBg:
      "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
    dotColor: "bg-indigo-500",
    quickAddBtn:
      "text-indigo-700 hover:bg-indigo-100/70 dark:text-indigo-300 dark:hover:bg-indigo-900/40",
  },
  inProgress: {
    topBorder: "border-t-4 border-t-amber-500",
    leftBorder: "border-l-4 border-l-amber-500",
    columnBg: "bg-amber-50/40 dark:bg-amber-950/15",
    columnBorder: "border-amber-200/75 dark:border-amber-900/50",
    headerBg: "bg-amber-100/60 dark:bg-amber-950/40",
    badgeBg:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/60 dark:text-amber-200 dark:border-amber-800",
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    pillBg:
      "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
    dotColor: "bg-amber-500",
    quickAddBtn:
      "text-amber-800 hover:bg-amber-100/70 dark:text-amber-300 dark:hover:bg-amber-900/40",
  },
  completed: {
    topBorder: "border-t-4 border-t-emerald-500",
    leftBorder: "border-l-4 border-l-emerald-500",
    columnBg: "bg-emerald-50/40 dark:bg-emerald-950/15",
    columnBorder: "border-emerald-200/75 dark:border-emerald-900/50",
    headerBg: "bg-emerald-100/60 dark:bg-emerald-950/40",
    badgeBg:
      "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/60 dark:text-emerald-200 dark:border-emerald-800",
    iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    pillBg:
      "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    dotColor: "bg-emerald-500",
    quickAddBtn:
      "text-emerald-700 hover:bg-emerald-100/70 dark:text-emerald-300 dark:hover:bg-emerald-900/40",
  },
};

const AVATAR_COLOR_CLASSES = [
  "bg-purple-100 text-[#4A1D96] dark:bg-purple-900/50 dark:text-purple-200",
  "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-200",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200",
  "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
  "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-200",
  "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-200",
];

export const getAvatarColorClass = (seed?: string): string => {
  const s = String(seed || "user");
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 997;
  }
  return AVATAR_COLOR_CLASSES[Math.abs(hash) % AVATAR_COLOR_CLASSES.length];
};

const PROJECT_DOT_CLASSES = [
  {
    dot: "bg-[#4A1D96]",
    softBg: "bg-purple-50 text-[#4A1D96] border-purple-200",
  },
  {
    dot: "bg-blue-600",
    softBg: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    dot: "bg-emerald-600",
    softBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    dot: "bg-amber-500",
    softBg: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    dot: "bg-rose-500",
    softBg: "bg-rose-50 text-rose-700 border-rose-200",
  },
  {
    dot: "bg-cyan-600",
    softBg: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
];

export const getProjectAccent = (index: number) =>
  PROJECT_DOT_CLASSES[Math.abs(index) % PROJECT_DOT_CLASSES.length];

export const normalizeStatus = (status: string): string =>
  String(status || "")
    .trim()
    .toLowerCase();

export const mapTaskToColumnKey = (task: any): ColumnKey => {
  const s = normalizeStatus(task?.status);
  if (s === "completed") return "completed";
  if (s === "in progress" || s === "in-progress" || s === "progress")
    return "inProgress";
  return "pending";
};

export const mapTaskToStatusLabel = (task: any): TaskStatus => {
  const key = mapTaskToColumnKey(task);
  if (key === "completed") return "Completed";
  if (key === "inProgress") return "In progress";
  return "Pending";
};

export const mapColumnToStatus = (column: ColumnKey): TaskStatus => {
  if (column === "completed") return "Completed";
  if (column === "inProgress") return "In progress";
  return "Pending";
};

export const getTaskId = (task: any): string =>
  String(task?._id || task?.id || "");

export const getProjectId = (project: any): string =>
  String(project?._id || project?.id || "");

export const getTaskDate = (task: any): string =>
  task?.dueDate || task?.endDate || task?.deadline || "";

export const getTodayDateInput = (): string =>
  new Date().toISOString().slice(0, 10);

export const formatShortDate = (value?: string): string => {
  if (!value) return "No date";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "No date";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
};

export const formatFullDate = (value?: string): string => {
  if (!value) return "Not set";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not set";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export type DueUrgency = "overdue" | "today" | "soon" | "normal" | "none";

export const getDueUrgency = (task: any): DueUrgency => {
  if (mapTaskToColumnKey(task) === "completed") return "normal";
  const raw = getTaskDate(task);
  if (!raw) return "none";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "none";

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 0) return "overdue";
  if (diffDays === 0) return "today";
  if (diffDays <= 2) return "soon";
  return "normal";
};

export const getAssignees = (item: any): any[] => {
  const people = item?.assignedTo || item?.team || item?.members || [];
  return Array.isArray(people) ? people : [];
};

export const resolvePerson = (person: any, employees: any[]) => {
  if (!person) return { id: "", name: "Team member", email: "", initials: "T" };
  if (typeof person === "string") {
    const found = employees.find(
      (e: any) =>
        (e?._id || e?.id) === person ||
        e?.email?.toLowerCase() === person.toLowerCase() ||
        e?.name?.toLowerCase() === person.toLowerCase()
    );
    const name = found?.name || found?.email || person;
    return {
      id: found?._id || found?.id || person,
      name,
      email: found?.email || "",
      initials: getInitials(name),
    };
  }
  const name = person?.name || person?.fullName || person?.email || "Member";
  return {
    id: person?._id || person?.id || name,
    name,
    email: person?.email || "",
    initials: getInitials(name),
  };
};

export const getInitials = (name: string): string => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const getComments = (task: any): any[] =>
  Array.isArray(task?.comments) ? task.comments : [];
