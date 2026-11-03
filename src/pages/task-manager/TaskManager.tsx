import * as React from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Command,
  Filter,
  FolderKanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuthStore } from "../../store/useAuthStore";
import { useEmployeeStore } from "../../store/useEmployeeStore";
import { useTaskStore } from "../../store/useTaskStore";
import { KanbanBoard } from "./components/KanbanBoard";
import { ProjectSidebar } from "./components/ProjectSidebar";
import { TaskCommandDialog } from "./components/TaskCommandDialog";
import { TaskDetailSheet } from "./components/TaskDetailSheet";
import { TaskListView } from "./components/TaskListView";
import {
  ConfirmDeleteDialog,
  ProjectFormDialog,
  TaskFormDialog,
} from "./components/TaskModals";
import {
  type ColumnKey,
  type DueFilter,
  type SortField,
  type TaskStatus,
  type ViewMode,
  formatFullDate,
  getAssignees,
  getAvatarColorClass,
  getComments,
  getDueUrgency,
  getProjectId,
  getTaskDate,
  getTaskId,
  getTodayDateInput,
  mapTaskToColumnKey,
  normalizeStatus,
  resolvePerson,
} from "./utils";

const TaskManager: React.FC = () => {
  const { isAdmin, user } = useAuthStore();
  const { employees, fetchEmployees } = useEmployeeStore();
  const {
    projects,
    tasks,
    selectedProject,
    isLoading,
    error,
    fetchProjects,
    fetchUserProjects,
    createProject,
    editProject,
    deleteProject,
    updateProjectOrder,
    resetPersonalProjectOrder,
    createTask,
    updateTask,
    commentTask,
    deleteComment,
    deleteTask,
    fetchProjectTasks,
    setSelectedProject,
  } = useTaskStore();

  // Workspace view & filter states
  const [viewMode, setViewMode] = React.useState<ViewMode>(() => {
    const saved = localStorage.getItem("hrm360_task_view_mode");
    return saved === "list" ? "list" : "board";
  });
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [dueFilter, setDueFilter] = React.useState<DueFilter>("all");
  const [onlyMyTasks, setOnlyMyTasks] = React.useState(false);
  const [assigneeFilterId, setAssigneeFilterId] = React.useState<string>("all");
  const [sortBy, setSortBy] = React.useState<SortField>("manual");
  const [sortAsc, setSortAsc] = React.useState(true);

  // Optimistic task overlay to avoid layout jank and full-screen spinners
  const [optimisticTasks, setOptimisticTasks] = React.useState<any[]>(tasks);
  React.useEffect(() => {
    setOptimisticTasks(tasks);
  }, [tasks]);

  // Intra-column manual card order per project persisted in localStorage
  const selectedProjectId = getProjectId(selectedProject);
  const [columnOrderMap, setColumnOrderMap] = React.useState<
    Record<string, string[]>
  >({});

  React.useEffect(() => {
    if (!selectedProjectId) return;
    try {
      const saved = localStorage.getItem(
        `hrm360_task_col_order_${selectedProjectId}`
      );
      if (saved) {
        setColumnOrderMap(JSON.parse(saved));
      } else {
        setColumnOrderMap({});
      }
    } catch {
      setColumnOrderMap({});
    }
  }, [selectedProjectId]);

  const saveColumnOrder = (nextMap: Record<string, string[]>) => {
    setColumnOrderMap(nextMap);
    if (selectedProjectId) {
      try {
        localStorage.setItem(
          `hrm360_task_col_order_${selectedProjectId}`,
          JSON.stringify(nextMap)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  // Inspector Drawer state
  const [activeTaskId, setActiveTaskId] = React.useState<string | null>(null);
  const activeTask = React.useMemo(
    () =>
      optimisticTasks.find((t) => getTaskId(t) === activeTaskId) || null,
    [optimisticTasks, activeTaskId]
  );

  // Modals & Command Palette state
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [projectDialogOpen, setProjectDialogOpen] = React.useState(false);
  const [editingProject, setEditingProject] = React.useState<any | null>(null);

  const [taskDialogOpen, setTaskDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<any | null>(null);
  const [defaultTaskStatus, setDefaultTaskStatus] =
    React.useState<TaskStatus>("Pending");

  const [deleteDialogState, setDeleteDialogState] = React.useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  }>({
    open: false,
    title: "",
    description: "",
    onConfirm: async () => {},
  });

  // Non-blocking toast banner
  const [toast, setToast] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const showToast = React.useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
    },
    []
  );

  React.useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Initial data load
  React.useEffect(() => {
    fetchEmployees();
    if (isAdmin) {
      fetchProjects();
    } else {
      fetchUserProjects();
    }
  }, [isAdmin, fetchProjects, fetchUserProjects, fetchEmployees]);

  // Fetch tasks when selected project changes
  React.useEffect(() => {
    if (!selectedProjectId) return;
    fetchProjectTasks({
      projectId: selectedProjectId,
      status: "All",
      page: 1,
      limit: 80,
    });
  }, [selectedProjectId, fetchProjectTasks]);

  // Surface store errors via toast
  React.useEffect(() => {
    if (error) {
      showToast("error", error);
    }
  }, [error, showToast]);

  // Persist view mode preference
  const handleSetViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem("hrm360_task_view_mode", mode);
  };

  // Global keyboard shortcuts (Linear-style)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === "/" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
        if (selectedProject) {
          e.preventDefault();
          setEditingTask(null);
          setDefaultTaskStatus("Pending");
          setTaskDialogOpen(true);
        }
      } else if (e.key.toLowerCase() === "v" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSetViewMode(viewMode === "board" ? "list" : "board");
      } else if (e.key === "[" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      } else if (e.key.toLowerCase() === "m" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOnlyMyTasks((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedProject, viewMode]);

  const currentUserId = String(
    (user as any)?._id || (user as any)?.id || ""
  );
  const currentUserEmail = String((user as any)?.email || "").toLowerCase();

  // Filter & Sort tasks
  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();

    return optimisticTasks.filter((task: any) => {
      // 1. Search query
      if (q) {
        const assigneesText = getAssignees(task)
          .map((p) => resolvePerson(p, employees).name)
          .join(" ");
        const commentsText = getComments(task)
          .map((c: any) => c?.comment || c?.message || "")
          .join(" ");
        const haystack = [
          task?.title,
          task?.description,
          task?.status,
          assigneesText,
          commentsText,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      // 2. "My Tasks" filter
      if (onlyMyTasks && (currentUserId || currentUserEmail)) {
        const assignees = getAssignees(task);
        const matchesMe = assignees.some((p: any) => {
          const resolved = resolvePerson(p, employees);
          return (
            (currentUserId && String(resolved.id) === currentUserId) ||
            (currentUserEmail &&
              resolved.email.toLowerCase() === currentUserEmail)
          );
        });
        if (!matchesMe) return false;
      }

      // 3. Specific Assignee filter
      if (assigneeFilterId !== "all") {
        const assignees = getAssignees(task);
        const matchesAssignee = assignees.some(
          (p: any) =>
            String(resolvePerson(p, employees).id) === assigneeFilterId
        );
        if (!matchesAssignee) return false;
      }

      // 4. Due urgency filter
      if (dueFilter !== "all") {
        const urgency = getDueUrgency(task);
        if (dueFilter === "overdue" && urgency !== "overdue") return false;
        if (dueFilter === "today" && urgency !== "today") return false;
        if (
          dueFilter === "upcoming" &&
          urgency !== "soon" &&
          urgency !== "normal"
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    optimisticTasks,
    search,
    onlyMyTasks,
    currentUserId,
    currentUserEmail,
    assigneeFilterId,
    dueFilter,
    employees,
  ]);

  // Group into columns & apply sorting
  const groupedColumns = React.useMemo<Record<ColumnKey, any[]>>(() => {
    const base: Record<ColumnKey, any[]> = {
      pending: [],
      inProgress: [],
      completed: [],
    };

    filteredTasks.forEach((task) => {
      const key = mapTaskToColumnKey(task);
      base[key].push(task);
    });

    const sortItems = (items: any[], colKey: ColumnKey) => {
      const copy = [...items];
      if (sortBy === "manual") {
        const order = columnOrderMap[colKey] || [];
        if (order.length === 0) return copy;
        return copy.sort((a, b) => {
          const ia = order.indexOf(getTaskId(a));
          const ib = order.indexOf(getTaskId(b));
          if (ia === -1 && ib === -1) return 0;
          if (ia === -1) return 1;
          if (ib === -1) return -1;
          return ia - ib;
        });
      }

      return copy.sort((a, b) => {
        let cmp = 0;
        if (sortBy === "title") {
          cmp = String(a?.title || "").localeCompare(String(b?.title || ""));
        } else if (sortBy === "dueDate") {
          const da = new Date(getTaskDate(a) || "9999-12-31").getTime();
          const db = new Date(getTaskDate(b) || "9999-12-31").getTime();
          cmp = da - db;
        } else if (sortBy === "status") {
          cmp = String(a?.status || "").localeCompare(String(b?.status || ""));
        }
        return sortAsc ? cmp : -cmp;
      });
    };

    return {
      pending: sortItems(base.pending, "pending"),
      inProgress: sortItems(base.inProgress, "inProgress"),
      completed: sortItems(base.completed, "completed"),
    };
  }, [filteredTasks, sortBy, sortAsc, columnOrderMap]);

  const handleSortChange = (field: SortField) => {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(true);
    }
  };

  /* ------------------------------------------------------------------------ */
  /*                              CRUD Handlers                               */
  /* ------------------------------------------------------------------------ */

  const handleProjectFormSubmit = async (payload: {
    title: string;
    startDate: string;
    dueDate: string;
    team: string[];
  }) => {
    if (editingProject) {
      const pid = getProjectId(editingProject);
      const ok = await editProject(pid, payload, {
        refreshUserProjects: !isAdmin,
      });
      if (ok) {
        showToast("success", "Project updated.");
        setEditingProject(null);
      }
    } else {
      const ok = await createProject(payload, {
        refreshUserProjects: !isAdmin,
      });
      if (ok) {
        showToast("success", "Project created.");
      }
    }
  };

  const promptDeleteProject = (project: any) => {
    const pid = getProjectId(project);
    if (!pid) return;
    const title = project?.title || project?.name || "this project";
    setDeleteDialogState({
      open: true,
      title: `Delete "${title}"?`,
      description:
        "This will permanently delete the project and remove all associated tasks. This action cannot be undone.",
      onConfirm: async () => {
        const ok = await deleteProject(pid);
        if (ok) showToast("success", "Project deleted.");
      },
    });
  };

  const handleStatusChange = async (task: any, nextStatus: TaskStatus) => {
    const taskId = getTaskId(task);
    if (!taskId || !selectedProjectId) return;
    if (normalizeStatus(task?.status) === normalizeStatus(nextStatus)) return;

    const previousTasks = optimisticTasks;
    setOptimisticTasks((prev) =>
      prev.map((t) =>
        getTaskId(t) === taskId ? { ...t, status: nextStatus } : t
      )
    );

    const ok = await updateTask({
      _id: taskId,
      status: nextStatus,
      dueDate: getTaskDate(task),
      title: task?.title,
      description: task?.description,
      projectId: selectedProjectId,
    });

    if (ok) {
      showToast("success", `Moved to ${nextStatus}`);
    } else {
      setOptimisticTasks(previousTasks);
    }
  };

  const handleReorderColumn = (
    columnKey: ColumnKey,
    draggedTaskId: string,
    targetTaskId: string | null
  ) => {
    if (!draggedTaskId || draggedTaskId === targetTaskId) return;
    const currentList = groupedColumns[columnKey].map((t) => getTaskId(t));
    const fromIdx = currentList.indexOf(draggedTaskId);
    if (fromIdx === -1) return;

    const nextIds = [...currentList];
    nextIds.splice(fromIdx, 1);

    if (targetTaskId) {
      const toIdx = nextIds.indexOf(targetTaskId);
      if (toIdx !== -1) {
        nextIds.splice(toIdx, 0, draggedTaskId);
      } else {
        nextIds.push(draggedTaskId);
      }
    } else {
      nextIds.push(draggedTaskId);
    }

    setSortBy("manual");
    saveColumnOrder({
      ...columnOrderMap,
      [columnKey]: nextIds,
    });
  };

  const handleQuickAddTask = async (title: string, status: TaskStatus) => {
    if (!selectedProjectId) return;
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const dueDate = nextWeek.toISOString().slice(0, 10);

    const ok = await createTask({
      projectId: selectedProjectId,
      title,
      description: "",
      startDate: getTodayDateInput(),
      dueDate,
      team: [],
    });

    if (ok) {
      if (status !== "Pending") {
        const latestTasks = useTaskStore.getState().tasks;
        const created = latestTasks.find(
          (t: any) =>
            String(t?.title || "").toLowerCase() === title.toLowerCase()
        );
        if (created) {
          await updateTask({
            _id: getTaskId(created),
            status,
            dueDate: getTaskDate(created) || dueDate,
            title: created.title,
            description: created.description || "",
            projectId: selectedProjectId,
          });
        }
      }
      showToast("success", "Task added.");
    }
  };

  const handleTaskFormSubmit = async (payload: {
    title: string;
    description: string;
    startDate: string;
    dueDate: string;
    status: TaskStatus;
    team: string[];
  }) => {
    if (!selectedProjectId) return;

    if (editingTask) {
      const taskId = getTaskId(editingTask);
      setOptimisticTasks((prev) =>
        prev.map((t) =>
          getTaskId(t) === taskId
            ? {
                ...t,
                title: payload.title,
                description: payload.description,
                dueDate: payload.dueDate,
                status: payload.status,
              }
            : t
        )
      );

      const ok = await updateTask({
        _id: taskId,
        title: payload.title,
        description: payload.description,
        dueDate: payload.dueDate,
        status: payload.status,
        projectId: selectedProjectId,
      });

      if (ok) {
        showToast("success", "Task updated.");
        setEditingTask(null);
      }
    } else {
      const ok = await createTask({
        projectId: selectedProjectId,
        title: payload.title,
        description: payload.description,
        startDate: payload.startDate,
        dueDate: payload.dueDate,
        team: payload.team,
      });

      if (ok) {
        if (payload.status !== "Pending") {
          const latestTasks = useTaskStore.getState().tasks;
          const created = latestTasks.find(
            (t: any) =>
              String(t?.title || "").toLowerCase() ===
              payload.title.toLowerCase()
          );
          if (created) {
            await updateTask({
              _id: getTaskId(created),
              status: payload.status,
              dueDate: payload.dueDate,
              title: payload.title,
              description: payload.description,
              projectId: selectedProjectId,
            });
          }
        }
        showToast("success", "Task created.");
      }
    }
  };

  const handleUpdateTaskFields = async (
    task: any,
    updates: { title?: string; description?: string; dueDate?: string }
  ) => {
    const taskId = getTaskId(task);
    if (!taskId || !selectedProjectId) return;

    const nextTitle = updates.title ?? task?.title;
    const nextDesc = updates.description ?? task?.description;
    const nextDue = updates.dueDate ?? getTaskDate(task);

    setOptimisticTasks((prev) =>
      prev.map((t) =>
        getTaskId(t) === taskId
          ? {
              ...t,
              title: nextTitle,
              description: nextDesc,
              dueDate: nextDue,
            }
          : t
      )
    );

    const ok = await updateTask({
      _id: taskId,
      status: task?.status || "Pending",
      title: nextTitle,
      description: nextDesc,
      dueDate: nextDue,
      projectId: selectedProjectId,
    });

    if (ok) {
      showToast("success", "Task saved.");
    }
  };

  const promptDeleteTask = (task: any) => {
    const taskId = getTaskId(task);
    if (!taskId) return;
    const title = task?.title || task?.name || "this task";
    setDeleteDialogState({
      open: true,
      title: `Delete "${title}"?`,
      description:
        "This task and its comment history will be permanently removed.",
      onConfirm: async () => {
        if (activeTaskId === taskId) setActiveTaskId(null);
        setOptimisticTasks((prev) =>
          prev.filter((t) => getTaskId(t) !== taskId)
        );
        const ok = await deleteTask(taskId);
        if (ok) showToast("success", "Task deleted.");
      },
    });
  };

  const handleBulkStatusChange = async (
    taskIds: string[],
    newStatus: TaskStatus
  ) => {
    if (!selectedProjectId || taskIds.length === 0) return;

    const idSet = new Set(taskIds);
    setOptimisticTasks((prev) =>
      prev.map((t) =>
        idSet.has(getTaskId(t)) ? { ...t, status: newStatus } : t
      )
    );

    for (const id of taskIds) {
      const task = optimisticTasks.find((t) => getTaskId(t) === id);
      if (task) {
        await updateTask({
          _id: id,
          status: newStatus,
          dueDate: getTaskDate(task),
          title: task?.title,
          description: task?.description,
          projectId: selectedProjectId,
        });
      }
    }
    showToast(
      "success",
      `Updated ${taskIds.length} task${taskIds.length === 1 ? "" : "s"} to ${newStatus}.`
    );
  };

  const promptBulkDelete = (taskIds: string[]) => {
    if (taskIds.length === 0) return;
    setDeleteDialogState({
      open: true,
      title: `Delete ${taskIds.length} selected task${taskIds.length === 1 ? "" : "s"}?`,
      description:
        "All selected tasks and their comments will be permanently removed.",
      onConfirm: async () => {
        const idSet = new Set(taskIds);
        setOptimisticTasks((prev) =>
          prev.filter((t) => !idSet.has(getTaskId(t)))
        );
        for (const id of taskIds) {
          await deleteTask(id);
        }
        showToast("success", `Deleted ${taskIds.length} tasks.`);
      },
    });
  };

  const handleAddComment = async (
    task: any,
    commentText: string,
    explicitTagIds: string[]
  ) => {
    const taskId = getTaskId(task);
    if (!taskId || !selectedProjectId) return;

    const tagSet = new Set<string>(explicitTagIds);
    const mentions = commentText.match(/@([\w\s]+)/g) || [];
    mentions.forEach((m) => {
      const clean = m.slice(1).trim().toLowerCase();
      const matched = employees.find((e: any) =>
        String(e?.name || "")
          .toLowerCase()
          .startsWith(clean)
      );
      if (matched) {
        const uid =
          matched.user?._id ||
          matched.user ||
          matched.userId ||
          matched.accountId ||
          matched._id ||
          matched.id;
        if (uid) tagSet.add(String(uid));
      }
    });

    const ok = await commentTask({
      taskId,
      comment: commentText,
      tags: Array.from(tagSet),
      projectId: selectedProjectId,
    });

    if (ok) {
      showToast("success", "Comment posted.");
    }
  };

  const handleDeleteComment = async (task: any, commentId: string) => {
    const taskId = getTaskId(task);
    if (!taskId || !selectedProjectId) return;
    const ok = await deleteComment({
      taskId,
      commentId,
      projectId: selectedProjectId,
    });
    if (ok) {
      showToast("success", "Comment deleted.");
    }
  };

  // Project stats
  const totalCount = optimisticTasks.length;
  const pendingCount = optimisticTasks.filter(
    (t) => mapTaskToColumnKey(t) === "pending"
  ).length;
  const inProgressCount = optimisticTasks.filter(
    (t) => mapTaskToColumnKey(t) === "inProgress"
  ).length;
  const completedCount = optimisticTasks.filter(
    (t) => mapTaskToColumnKey(t) === "completed"
  ).length;
  const overdueCount = optimisticTasks.filter(
    (t) => getDueUrgency(t) === "overdue"
  ).length;
  const completionPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const inProgressPct =
    totalCount > 0 ? Math.round((inProgressCount / totalCount) * 100) : 0;

  const projectAssignees = getAssignees(selectedProject);
  const hasActiveFilters =
    Boolean(search.trim()) ||
    onlyMyTasks ||
    dueFilter !== "all" ||
    assigneeFilterId !== "all";

  return (
    <TooltipProvider delayDuration={150}>
      <div className="w-full max-w-[1440px] mx-auto space-y-4 pb-8">
        {/* Non-blocking Toast Notification */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-all ${
              toast.type === "success" ? "bg-emerald-600" : "bg-rose-600"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <AlertCircle className="size-4 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 rounded p-0.5 hover:bg-white/20"
              aria-label="Dismiss notification"
            >
              <X className="size-3" />
            </button>
          </div>
        )}

        {/* Top Page Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 text-[#4A1D96] dark:bg-purple-950/60 dark:text-purple-300 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                Workspace
              </span>
              <span className="text-[11px] text-muted-foreground">
                Tasks & Projects
              </span>
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              Task Management
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Command Palette Trigger */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCommandOpen(true)}
              className="gap-2 text-muted-foreground hover:text-foreground"
            >
              <Command className="size-3.5 text-[#4A1D96]" />
              <span className="hidden sm:inline">Command</span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono">
                ⌘K
              </kbd>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingProject(null);
                setProjectDialogOpen(true);
              }}
              className="border-purple-200 text-[#4A1D96] hover:bg-purple-50 dark:border-purple-900 dark:text-purple-300"
            >
              <FolderKanban className="size-3.5" />
              <span>New Project</span>
            </Button>

            <Button
              size="sm"
              disabled={!selectedProject}
              onClick={() => {
                setEditingTask(null);
                setDefaultTaskStatus("Pending");
                setTaskDialogOpen(true);
              }}
              className="bg-[#4A1D96] hover:bg-[#3d177d] text-white"
            >
              <Plus className="size-3.5" />
              <span>New Task</span>
              <kbd className="ml-1 hidden sm:inline-block rounded bg-white/20 px-1.5 py-0.2 text-[10px] font-mono text-white">
                C
              </kbd>
            </Button>
          </div>
        </header>

        {/* Colorful KPI Summary Cards */}
        {selectedProject && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Total Tasks */}
            <div className="flex items-center justify-between rounded-2xl border border-purple-200/80 bg-purple-50/55 dark:border-purple-900/50 dark:bg-purple-950/20 p-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                  Total Tasks
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">
                  {totalCount}
                </p>
              </div>
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-[#4A1D96] text-white shadow-2xs">
                <FolderKanban className="size-4" />
              </span>
            </div>

            {/* Pending Tasks */}
            <div className="flex items-center justify-between rounded-2xl border border-indigo-200/80 bg-indigo-50/55 dark:border-indigo-900/50 dark:bg-indigo-950/20 p-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  Pending
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">
                  {pendingCount}
                </p>
              </div>
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-2xs">
                <Circle className="size-4" />
              </span>
            </div>

            {/* In Progress Tasks */}
            <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-amber-50/55 dark:border-amber-900/50 dark:bg-amber-950/20 p-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  In Progress
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">
                  {inProgressCount}
                </p>
              </div>
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-amber-500 text-white shadow-2xs">
                <Clock className="size-4" />
              </span>
            </div>

            {/* Completed Tasks */}
            <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/55 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Completed
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">
                  {completedCount}
                </p>
              </div>
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                <CheckCircle2 className="size-4" />
              </span>
            </div>
          </div>
        )}

        {/* Main Workspace Split Layout */}
        <div className="flex flex-col lg:flex-row gap-4 items-start">
          {/* Left Project Sidebar */}
          <ProjectSidebar
            projects={projects}
            selectedProject={selectedProject}
            isLoading={isLoading}
            isAdmin={isAdmin}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
            onSelectProject={(project) => {
              setSelectedProject(project);
              setActiveTaskId(null);
            }}
            onCreateProject={() => {
              setEditingProject(null);
              setProjectDialogOpen(true);
            }}
            onEditProject={(project) => {
              setEditingProject(project);
              setProjectDialogOpen(true);
            }}
            onDeleteProject={promptDeleteProject}
            onReorderProjects={(nextProjects) =>
              updateProjectOrder(nextProjects, isAdmin)
            }
            onResetOrder={resetPersonalProjectOrder}
          />

          {/* Right Workspace Canvas */}
          <main className="flex-1 min-w-0 w-full space-y-4">
            {!selectedProject ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
                <FolderKanban className="size-8 text-[#4A1D96] mx-auto mb-3 opacity-80" />
                <h2 className="text-base font-semibold text-foreground">
                  No project selected
                </h2>
                <p className="mt-1 text-xs text-muted-foreground max-w-md mx-auto">
                  Select a project from the sidebar or create a new project to
                  manage tasks on the Kanban board or list view.
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingProject(null);
                    setProjectDialogOpen(true);
                  }}
                  className="mt-4 bg-[#4A1D96] hover:bg-[#3d177d] text-white"
                >
                  <Plus className="size-3.5" /> Create project
                </Button>
              </div>
            ) : (
              <>
                {/* Project Context Header Card */}
                <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base sm:text-lg font-semibold text-foreground truncate">
                          {selectedProject?.title ||
                            selectedProject?.name ||
                            "Untitled Project"}
                        </h2>
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                          {completionPct}% complete
                        </span>
                        {overdueCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                            <AlertCircle className="size-3" />
                            {overdueCount} overdue
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3.5 text-[#4A1D96]" />
                          Target:{" "}
                          <strong className="font-medium text-foreground">
                            {formatFullDate(getTaskDate(selectedProject))}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="font-medium text-emerald-600 dark:text-emerald-400">
                            {completedCount} done
                          </strong>{" "}
                          ·{" "}
                          <strong className="font-medium text-amber-600 dark:text-amber-400">
                            {inProgressCount} in progress
                          </strong>{" "}
                          ·{" "}
                          <strong className="font-medium text-indigo-600 dark:text-indigo-400">
                            {pendingCount} pending
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Right: Project Team Avatars + Project Quick Actions */}
                    <div className="flex items-center gap-2.5 shrink-0">
                      {projectAssignees.length > 0 && (
                        <div className="flex -space-x-1.5 overflow-hidden">
                          {projectAssignees
                            .slice(0, 5)
                            .map((person: any, i: number) => {
                              const resolved = resolvePerson(
                                person,
                                employees
                              );
                              const avatarColor = getAvatarColorClass(
                                resolved.name || resolved.id
                              );
                              return (
                                <Tooltip key={`${resolved.id}-${i}`}>
                                  <TooltipTrigger asChild>
                                    <Avatar
                                      size="sm"
                                      className="size-6 ring-2 ring-card"
                                    >
                                      <AvatarFallback
                                        className={`${avatarColor} text-[10px] font-semibold`}
                                      >
                                        {resolved.initials}
                                      </AvatarFallback>
                                    </Avatar>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {resolved.name}
                                  </TooltipContent>
                                </Tooltip>
                              );
                            })}
                          {projectAssignees.length > 5 && (
                            <Avatar
                              size="sm"
                              className="size-6 ring-2 ring-card"
                            >
                              <AvatarFallback className="bg-muted text-muted-foreground text-[9px] font-semibold">
                                +{projectAssignees.length - 5}
                              </AvatarFallback>
                            </Avatar>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() =>
                                fetchProjectTasks({
                                  projectId: selectedProjectId,
                                  status: "All",
                                  page: 1,
                                  limit: 80,
                                })
                              }
                              aria-label="Refresh tasks"
                            >
                              <RefreshCw
                                className={`size-3.5 ${
                                  isLoading ? "animate-spin" : ""
                                }`}
                              />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Refresh board</TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => {
                                setEditingProject(selectedProject);
                                setProjectDialogOpen(true);
                              }}
                              aria-label="Edit project"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Edit project</TooltipContent>
                        </Tooltip>

                        {isAdmin && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() =>
                                  promptDeleteProject(selectedProject)
                                }
                                aria-label="Delete project"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Delete project</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Segmented flat solid progress bar (Emerald Completed + Amber In Progress + Indigo Pending) */}
                  <div
                    role="progressbar"
                    aria-valuenow={completionPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Project completion progress"
                    className="flex h-2 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950/60"
                  >
                    <div
                      className="h-full bg-emerald-500 transition-all duration-200 ease-out"
                      style={{ width: `${completionPct}%` }}
                      title={`Completed: ${completionPct}%`}
                    />
                    <div
                      className="h-full bg-amber-500 transition-all duration-200 ease-out"
                      style={{ width: `${inProgressPct}%` }}
                      title={`In Progress: ${inProgressPct}%`}
                    />
                  </div>
                </div>

                {/* Filter, Search & View Switcher Toolbar */}
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border bg-card p-2.5 shadow-2xs">
                  {/* Left: Search + Filter pills */}
                  <div className="flex flex-1 items-center gap-2 flex-wrap">
                    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                      <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        ref={searchInputRef}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Filter tasks... (Press /)"
                        className="h-8 pl-8 pr-7 text-xs"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          aria-label="Clear search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          <X className="size-3" />
                        </button>
                      )}
                    </div>

                    {/* My Tasks quick toggle */}
                    <Button
                      type="button"
                      variant={onlyMyTasks ? "default" : "outline"}
                      size="sm"
                      onClick={() => setOnlyMyTasks((prev) => !prev)}
                      className={
                        onlyMyTasks
                          ? "bg-[#4A1D96] hover:bg-[#3d177d] text-white"
                          : ""
                      }
                    >
                      <UserCheck className="size-3.5" />
                      <span>My tasks</span>
                    </Button>

                    {/* Due Date Filter Dropdown */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant={dueFilter !== "all" ? "default" : "outline"}
                          size="sm"
                          className={
                            dueFilter !== "all"
                              ? "bg-[#4A1D96] hover:bg-[#3d177d] text-white"
                              : ""
                          }
                        >
                          <Filter className="size-3.5" />
                          <span>
                            {dueFilter === "all"
                              ? "Due date"
                              : dueFilter === "overdue"
                                ? "Overdue"
                                : dueFilter === "today"
                                  ? "Due Today"
                                  : "Upcoming"}
                          </span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuLabel>Filter by due date</DropdownMenuLabel>
                        <DropdownMenuItem
                          onClick={() => setDueFilter("all")}
                        >
                          All dates
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDueFilter("overdue")}
                        >
                          Overdue only
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDueFilter("today")}
                        >
                          Due today
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDueFilter("upcoming")}
                        >
                          Upcoming
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    {/* Assignee Filter Dropdown */}
                    {projectAssignees.length > 0 && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant={
                              assigneeFilterId !== "all" ? "default" : "outline"
                            }
                            size="sm"
                            className={
                              assigneeFilterId !== "all"
                                ? "bg-[#4A1D96] hover:bg-[#3d177d] text-white"
                                : ""
                            }
                          >
                            <span>
                              {assigneeFilterId === "all"
                                ? "Assignee"
                                : resolvePerson(assigneeFilterId, employees)
                                    .name}
                            </span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="max-h-60">
                          <DropdownMenuLabel>
                            Filter by assignee
                          </DropdownMenuLabel>
                          <DropdownMenuItem
                            onClick={() => setAssigneeFilterId("all")}
                          >
                            All members
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {projectAssignees.map((p: any, i: number) => {
                            const resolved = resolvePerson(p, employees);
                            return (
                              <DropdownMenuItem
                                key={`${resolved.id}-${i}`}
                                onClick={() =>
                                  setAssigneeFilterId(String(resolved.id))
                                }
                              >
                                {resolved.name}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}

                    {hasActiveFilters && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => {
                          setSearch("");
                          setOnlyMyTasks(false);
                          setDueFilter("all");
                          setAssigneeFilterId("all");
                        }}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3" /> Reset
                      </Button>
                    )}
                  </div>

                  {/* Right: Board / List Segmented Switcher */}
                  <div
                    role="group"
                    aria-label="View mode switcher"
                    className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-0.5 self-start sm:self-auto"
                  >
                    <button
                      type="button"
                      onClick={() => handleSetViewMode("board")}
                      aria-pressed={viewMode === "board"}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                        viewMode === "board"
                          ? "bg-[#4A1D96] text-white shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <LayoutGrid className="size-3.5" />
                      <span>Board</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetViewMode("list")}
                      aria-pressed={viewMode === "list"}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                        viewMode === "list"
                          ? "bg-[#4A1D96] text-white shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <List className="size-3.5" />
                      <span>List</span>
                    </button>
                  </div>
                </div>

                {/* Active View: Kanban Board or Linear List View */}
                {viewMode === "board" ? (
                  <KanbanBoard
                    columns={groupedColumns}
                    employees={employees}
                    isLoading={isLoading}
                    selectedTaskId={activeTaskId}
                    onSelectTask={(task) => setActiveTaskId(getTaskId(task))}
                    onStatusChange={handleStatusChange}
                    onReorderColumn={handleReorderColumn}
                    onQuickAddTask={handleQuickAddTask}
                    onOpenNewTaskModal={(status = "Pending") => {
                      setEditingTask(null);
                      setDefaultTaskStatus(status);
                      setTaskDialogOpen(true);
                    }}
                    onEditTask={(task) => {
                      setEditingTask(task);
                      setTaskDialogOpen(true);
                    }}
                    onDeleteTask={promptDeleteTask}
                  />
                ) : (
                  <TaskListView
                    columns={groupedColumns}
                    employees={employees}
                    isLoading={isLoading}
                    selectedTaskId={activeTaskId}
                    sortBy={sortBy}
                    sortAsc={sortAsc}
                    onSortChange={handleSortChange}
                    onSelectTask={(task) => setActiveTaskId(getTaskId(task))}
                    onStatusChange={handleStatusChange}
                    onInlineTitleSave={(task, newTitle) =>
                      handleUpdateTaskFields(task, { title: newTitle })
                    }
                    onBulkStatusChange={handleBulkStatusChange}
                    onBulkDelete={promptBulkDelete}
                    onOpenNewTaskModal={(status = "Pending") => {
                      setEditingTask(null);
                      setDefaultTaskStatus(status);
                      setTaskDialogOpen(true);
                    }}
                    onEditTask={(task) => {
                      setEditingTask(task);
                      setTaskDialogOpen(true);
                    }}
                    onDeleteTask={promptDeleteTask}
                  />
                )}

                {/* Keyboard Shortcuts Hint Bar */}
                <div className="hidden sm:flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-4 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="size-3 text-[#4A1D96]" />
                      <strong className="font-medium text-foreground">
                        Shortcuts:
                      </strong>
                    </span>
                    <span>
                      <kbd className="rounded border border-border bg-background px-1 py-0.5 text-[10px] font-mono">
                        ⌘K
                      </kbd>{" "}
                      Command palette
                    </span>
                    <span>
                      <kbd className="rounded border border-border bg-background px-1 py-0.5 text-[10px] font-mono">
                        C
                      </kbd>{" "}
                      New task
                    </span>
                    <span>
                      <kbd className="rounded border border-border bg-background px-1 py-0.5 text-[10px] font-mono">
                        V
                      </kbd>{" "}
                      Switch view
                    </span>
                    <span>
                      <kbd className="rounded border border-border bg-background px-1 py-0.5 text-[10px] font-mono">
                        /
                      </kbd>{" "}
                      Search
                    </span>
                    <span>
                      <kbd className="rounded border border-border bg-background px-1 py-0.5 text-[10px] font-mono">
                        [
                      </kbd>{" "}
                      Toggle projects
                    </span>
                  </div>
                </div>
              </>
            )}
          </main>
        </div>

        {/* Slide-over Task Inspector Drawer */}
        <TaskDetailSheet
          task={activeTask}
          open={Boolean(activeTask)}
          onOpenChange={(isOpen) => {
            if (!isOpen) setActiveTaskId(null);
          }}
          employees={employees}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          onStatusChange={handleStatusChange}
          onUpdateTaskFields={handleUpdateTaskFields}
          onAddComment={handleAddComment}
          onDeleteComment={handleDeleteComment}
          onEditTaskModal={(task) => {
            setEditingTask(task);
            setTaskDialogOpen(true);
          }}
          onDeleteTask={promptDeleteTask}
        />

        {/* Create / Edit Project Modal */}
        <ProjectFormDialog
          open={projectDialogOpen}
          onOpenChange={setProjectDialogOpen}
          initialProject={editingProject}
          employees={employees}
          onSubmit={handleProjectFormSubmit}
        />

        {/* Create / Edit Task Modal */}
        <TaskFormDialog
          open={taskDialogOpen}
          onOpenChange={setTaskDialogOpen}
          initialTask={editingTask}
          defaultStatus={defaultTaskStatus}
          employees={employees}
          onSubmit={handleTaskFormSubmit}
        />

        {/* Delete Confirmation AlertDialog */}
        <ConfirmDeleteDialog
          open={deleteDialogState.open}
          onOpenChange={(isOpen) =>
            setDeleteDialogState((prev) => ({ ...prev, open: isOpen }))
          }
          title={deleteDialogState.title}
          description={deleteDialogState.description}
          onConfirm={deleteDialogState.onConfirm}
        />

        {/* Cmd+K Command Palette */}
        <TaskCommandDialog
          open={commandOpen}
          onOpenChange={setCommandOpen}
          projects={projects}
          tasks={optimisticTasks}
          viewMode={viewMode}
          onlyMyTasks={onlyMyTasks}
          onSetViewMode={handleSetViewMode}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onToggleOnlyMyTasks={() => setOnlyMyTasks((prev) => !prev)}
          onSetDueFilter={setDueFilter}
          onCreateTask={() => {
            setEditingTask(null);
            setDefaultTaskStatus("Pending");
            setTaskDialogOpen(true);
          }}
          onCreateProject={() => {
            setEditingProject(null);
            setProjectDialogOpen(true);
          }}
          onSelectProject={(project) => {
            setSelectedProject(project);
            setActiveTaskId(null);
          }}
          onSelectTask={(task) => setActiveTaskId(getTaskId(task))}
        />
      </div>
    </TooltipProvider>
  );
};

export default TaskManager;
