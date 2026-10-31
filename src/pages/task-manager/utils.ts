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

