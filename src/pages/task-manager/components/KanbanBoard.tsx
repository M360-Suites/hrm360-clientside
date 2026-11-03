import * as React from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  GripVertical,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  COLUMNS,
  COLUMN_THEMES,
  type ColumnKey,
  type TaskStatus,
  formatShortDate,
  getAssignees,
  getAvatarColorClass,
  getComments,
  getDueUrgency,
  getTaskDate,
  getTaskId,
  mapColumnToStatus,
  mapTaskToColumnKey,
  resolvePerson,
} from "../utils";

interface KanbanBoardProps {
  columns: Record<ColumnKey, any[]>;
  employees: any[];
  isLoading: boolean;
  selectedTaskId: string | null;
  onSelectTask: (task: any) => void;
  onStatusChange: (task: any, newStatus: TaskStatus) => void;
  onReorderColumn: (
    columnKey: ColumnKey,
    draggedTaskId: string,
    targetTaskId: string | null
  ) => void;
  onQuickAddTask: (title: string, status: TaskStatus) => Promise<void>;
  onOpenNewTaskModal: (defaultStatus?: TaskStatus) => void;
  onEditTask: (task: any) => void;
  onDeleteTask: (task: any) => void;
}

export const StatusIcon: React.FC<{
  columnKey: ColumnKey;
  className?: string;
}> = ({ columnKey, className = "size-4" }) => {
  if (columnKey === "completed") {
    return (
      <CheckCircle2
        className={`${className} text-emerald-600 dark:text-emerald-400 shrink-0`}
      />
    );
  }
  if (columnKey === "inProgress") {
    return (
      <Clock
        className={`${className} text-amber-600 dark:text-amber-400 shrink-0`}
      />
    );
  }
  return (
    <Circle
      className={`${className} text-indigo-600 dark:text-indigo-400 shrink-0`}
    />
  );
};

export const DueDateBadge: React.FC<{ task: any }> = ({ task }) => {
  const rawDate = getTaskDate(task);
  const urgency = getDueUrgency(task);
  const formatted = formatShortDate(rawDate);

  if (!rawDate) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <Calendar className="size-3" />
        No date
      </span>
    );
  }

  if (urgency === "overdue") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 border border-rose-500/20">
        <AlertCircle className="size-3" />
        {formatted} · Overdue
      </span>
    );
  }

  if (urgency === "today") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 border border-amber-500/20">
        <Calendar className="size-3" />
        Today
      </span>
    );
  }

  if (urgency === "soon") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
        <Calendar className="size-3" />
        {formatted}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 text-sky-700 border border-sky-200/70 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900 px-1.5 py-0.5 text-[11px] font-medium">
      <Calendar className="size-3" />
      {formatted}
    </span>
  );
};

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  columns,
  employees,
  isLoading,
  selectedTaskId,
  onSelectTask,
  onStatusChange,
  onReorderColumn,
  onQuickAddTask,
  onOpenNewTaskModal,
  onEditTask,
  onDeleteTask,
}) => {
  const [collapsedCols, setCollapsedCols] = React.useState<
    Record<ColumnKey, boolean>
  >({
    pending: false,
    inProgress: false,
    completed: false,
  });

  // Mobile active column tab for <=768px screens
  const [mobileColumn, setMobileColumn] = React.useState<ColumnKey>("pending");

  // Drag state
  const [draggedTask, setDraggedTask] = React.useState<any | null>(null);
  const [dragOverColumn, setDragOverColumn] = React.useState<ColumnKey | null>(
    null
  );
  const [dragOverTaskId, setDragOverTaskId] = React.useState<string | null>(
    null
  );

  // Quick-add state per column
  const [quickAddOpen, setQuickAddOpen] = React.useState<
    Record<ColumnKey, boolean>
  >({
    pending: false,
    inProgress: false,
    completed: false,
  });
  const [quickAddTitle, setQuickAddTitle] = React.useState<
    Record<ColumnKey, string>
  >({
    pending: "",
    inProgress: "",
    completed: "",
  });
  const [quickAddSubmitting, setQuickAddSubmitting] = React.useState<
    Record<ColumnKey, boolean>
  >({
    pending: false,
    inProgress: false,
    completed: false,
  });

  const toggleCollapse = (key: ColumnKey) => {
    setCollapsedCols((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleQuickAddSubmit = async (
    e: React.FormEvent,
    colKey: ColumnKey
  ) => {
    e.preventDefault();
    const title = quickAddTitle[colKey]?.trim();
    if (!title || quickAddSubmitting[colKey]) return;

    setQuickAddSubmitting((prev) => ({ ...prev, [colKey]: true }));
    try {
      await onQuickAddTask(title, mapColumnToStatus(colKey));
      setQuickAddTitle((prev) => ({ ...prev, [colKey]: "" }));
      setQuickAddOpen((prev) => ({ ...prev, [colKey]: false }));
    } finally {
      setQuickAddSubmitting((prev) => ({ ...prev, [colKey]: false }));
    }
  };

  const totalTasks =
    columns.pending.length +
    columns.inProgress.length +
    columns.completed.length;

  if (isLoading && totalTasks === 0) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map((col) => (
          <div
            key={col.key}
            className="rounded-2xl border border-border bg-muted/30 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-8 rounded-full" />
            </div>
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-border bg-card p-3.5 space-y-2.5"
              >
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-3/5" />
                <div className="flex items-center justify-between pt-2">
                  <Skeleton className="h-5 w-20 rounded-md" />
                  <Skeleton className="h-6 w-12 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      {/* Mobile Column Switcher Tabs (<= 768px) */}
      <div
        role="tablist"
        aria-label="Board status columns"
        className="flex md:hidden items-center gap-1.5 rounded-xl border border-border bg-muted/40 p-1 mb-3"
      >
        {COLUMNS.map((col) => {
          const isActive = mobileColumn === col.key;
          const count = columns[col.key].length;
          const theme = COLUMN_THEMES[col.key];
          return (
            <button
              key={col.key}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setMobileColumn(col.key)}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-medium transition-all ${
                isActive
                  ? "bg-card text-foreground shadow-2xs border border-border/60"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <StatusIcon columnKey={col.key} className="size-3.5" />
              <span className="truncate">{col.title}</span>
              <span
                className={`rounded-full border px-1.5 py-0.2 text-[10px] font-semibold ${theme.badgeBg}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Board Columns Container */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch min-h-[480px]">
        {COLUMNS.map((col) => {
          const items = columns[col.key] || [];
          const isCollapsed = collapsedCols[col.key];
          const isDropTarget = dragOverColumn === col.key;
          const isMobileHidden = mobileColumn !== col.key;
          const theme = COLUMN_THEMES[col.key];

          // Collapsed vertical column rail on desktop
          if (isCollapsed) {
            return (
              <div
                key={col.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverColumn !== col.key) setDragOverColumn(col.key);
                }}
                onDragLeave={() => {
                  if (dragOverColumn === col.key) setDragOverColumn(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedTask) {
                    const fromCol = mapTaskToColumnKey(draggedTask);
                    if (fromCol !== col.key) {
                      onStatusChange(draggedTask, col.status);
                    }
                  }
                  setDraggedTask(null);
                  setDragOverColumn(null);
                  setDragOverTaskId(null);
                }}
                className={`${
                  isMobileHidden ? "hidden md:flex" : "flex"
                } md:w-12 shrink-0 flex-col items-center justify-between rounded-2xl border py-3 px-1.5 transition-all ${theme.topBorder} ${theme.columnBg} ${
                  isDropTarget
                    ? "border-[#4A1D96] ring-2 ring-[#4A1D96]/20"
                    : theme.columnBorder
                }`}
              >
                <div className="flex flex-col items-center gap-3">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => toggleCollapse(col.key)}
                        aria-label={`Expand ${col.title} column`}
                      >
                        <ChevronRight className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      Expand {col.title}
                    </TooltipContent>
                  </Tooltip>

                  <span
                    className={`inline-flex size-6 items-center justify-center rounded-lg ${theme.iconBg}`}
                  >
                    <StatusIcon columnKey={col.key} className="size-3.5" />
                  </span>

                  <span
                    className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${theme.badgeBg}`}
                  >
                    {items.length}
                  </span>
                </div>

                <div className="my-6 flex-1 flex items-center justify-center">
                  <span className="text-xs font-semibold tracking-wider uppercase text-foreground/80 [writing-mode:vertical-rl] rotate-180 select-none">
                    {col.title}
                  </span>
                </div>

                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => {
                    toggleCollapse(col.key);
                    setQuickAddOpen((prev) => ({ ...prev, [col.key]: true }));
                  }}
                  aria-label={`Add task to ${col.title}`}
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>
            );
          }

          return (
            <section
              key={col.key}
              aria-label={`${col.title} column`}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverColumn !== col.key) setDragOverColumn(col.key);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  if (dragOverColumn === col.key) setDragOverColumn(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedTask) {
                  const fromCol = mapTaskToColumnKey(draggedTask);
                  if (fromCol !== col.key) {
                    onStatusChange(draggedTask, col.status);
                  } else {
                    onReorderColumn(
                      col.key,
                      getTaskId(draggedTask),
                      dragOverTaskId
                    );
                  }
                }
                setDraggedTask(null);
                setDragOverColumn(null);
                setDragOverTaskId(null);
              }}
              className={`${
                isMobileHidden ? "hidden md:flex" : "flex"
              } flex-1 min-w-0 flex-col rounded-2xl border p-3 transition-colors ${theme.topBorder} ${
                isDropTarget
                  ? "border-[#4A1D96] bg-[#4A1D96]/[0.04] ring-2 ring-[#4A1D96]/15"
                  : `${theme.columnBorder} ${theme.columnBg}`
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between gap-2 pb-3 mb-2.5 border-b border-border/70 px-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`inline-flex size-6 items-center justify-center rounded-lg shrink-0 ${theme.iconBg}`}
                  >
                    <StatusIcon columnKey={col.key} className="size-3.5" />
                  </span>
                  <h4 className="text-xs font-semibold text-foreground truncate">
                    {col.title}
                  </h4>
                  <span
                    className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${theme.badgeBg}`}
                  >
                    {items.length}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          setQuickAddOpen((prev) => ({
                            ...prev,
                            [col.key]: !prev[col.key],
                          }))
                        }
                        aria-label={`Quick add task to ${col.title}`}
                        className={theme.quickAddBtn}
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Quick add task</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => toggleCollapse(col.key)}
                        aria-label={`Collapse ${col.title} column`}
                        className="hidden md:inline-flex text-muted-foreground hover:text-foreground"
                      >
                        <ChevronLeft className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Collapse column</TooltipContent>
                  </Tooltip>
                </div>
              </div>

              {/* Column Cards List */}
              <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
                {items.length === 0 && !quickAddOpen[col.key] ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-card/70 px-4 py-8 text-center">
                    <span
                      className={`inline-flex size-8 items-center justify-center rounded-xl mb-2 ${theme.iconBg}`}
                    >
                      <StatusIcon columnKey={col.key} className="size-4" />
                    </span>
                    <p className="text-xs font-medium text-foreground">
                      No {col.title.toLowerCase()} tasks
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {col.description}
                    </p>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        setQuickAddOpen((prev) => ({
                          ...prev,
                          [col.key]: true,
                        }))
                      }
                      className="mt-3"
                    >
                      <Plus className="size-3" /> Add task
                    </Button>
                  </div>
                ) : (
                  items.map((task: any, idx: number) => {
                    const taskId = getTaskId(task) || `${col.key}-${idx}`;
                    const isSelected = selectedTaskId === taskId;
                    const isDragged =
                      draggedTask && getTaskId(draggedTask) === taskId;
                    const isCardDropTarget =
                      dragOverTaskId === taskId && !isDragged;
                    const assignees = getAssignees(task);
                    const comments = getComments(task);
                    const isDone = col.key === "completed";

                    return (
                      <article
                        key={taskId}
                        tabIndex={0}
                        role="button"
                        aria-label={`Task: ${task?.title || "Untitled task"}. Status: ${col.title}. Press Enter to inspect.`}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedTask(task);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dragOverColumn !== col.key) {
                            setDragOverColumn(col.key);
                          }
                          if (dragOverTaskId !== taskId) {
                            setDragOverTaskId(taskId);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedTask(null);
                          setDragOverColumn(null);
                          setDragOverTaskId(null);
                        }}
                        onClick={() => onSelectTask(task)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectTask(task);
                          } else if (e.key === "[") {
                            e.preventDefault();
                            if (col.key === "completed") {
                              onStatusChange(task, "In progress");
                            } else if (col.key === "inProgress") {
                              onStatusChange(task, "Pending");
                            }
                          } else if (e.key === "]") {
                            e.preventDefault();
                            if (col.key === "pending") {
                              onStatusChange(task, "In progress");
                            } else if (col.key === "inProgress") {
                              onStatusChange(task, "Completed");
                            }
                          }
                        }}
                        className={`group relative rounded-xl border bg-card p-3.5 text-left transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A1D96] ${theme.leftBorder} ${
                          isDragged
                            ? "opacity-40 scale-[0.98]"
                            : "opacity-100"
                        } ${
                          isCardDropTarget
                            ? "border-t-2 border-t-[#4A1D96]"
                            : ""
                        } ${
                          isSelected
                            ? "border-[#4A1D96] ring-2 ring-[#4A1D96]/15 shadow-xs"
                            : "border-border hover:border-[#4A1D96]/40 hover:shadow-xs"
                        }`}
                      >
                        {/* Top row: Status selector + Title + Actions menu */}
                        <div className="flex items-start gap-2">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                onClick={(e) => e.stopPropagation()}
                                aria-label="Change task status"
                                className={`mt-0.5 rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${theme.iconBg}`}
                              >
                                <StatusIcon
                                  columnKey={col.key}
                                  className="size-3.5"
                                />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="start"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <DropdownMenuLabel>Move to</DropdownMenuLabel>
                              {COLUMNS.map((targetCol) => (
                                <DropdownMenuItem
                                  key={targetCol.key}
                                  disabled={targetCol.key === col.key}
                                  onClick={() =>
                                    onStatusChange(task, targetCol.status)
                                  }
                                >
                                  <StatusIcon
                                    columnKey={targetCol.key}
                                    className="size-3.5"
                                  />
                                  {targetCol.title}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <div className="min-w-0 flex-1">
                            <h5
                              className={`text-xs font-semibold leading-snug line-clamp-2 ${
                                isDone
                                  ? "line-through text-muted-foreground"
                                  : "text-foreground"
                              }`}
                            >
                              {task?.title || task?.name || "Untitled Task"}
                            </h5>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100">
                            <span
                              className="cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground p-0.5"
                              title="Drag card"
                            >
                              <GripVertical className="size-3.5" />
                            </span>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  aria-label="Task actions"
                                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <MoreHorizontal className="size-3.5" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-44"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <DropdownMenuItem
                                  onClick={() => onSelectTask(task)}
                                >
                                  <MessageSquare className="size-3.5" /> Inspect
                                  & comments
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => onEditTask(task)}
                                >
                                  <Pencil className="size-3.5" /> Edit details
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuLabel>Status</DropdownMenuLabel>
                                {COLUMNS.map((c) => (
                                  <DropdownMenuItem
                                    key={c.key}
                                    disabled={c.key === col.key}
                                    onClick={() =>
                                      onStatusChange(task, c.status)
                                    }
                                  >
                                    <StatusIcon
                                      columnKey={c.key}
                                      className="size-3.5"
                                    />
                                    {c.title}
                                  </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => onDeleteTask(task)}
                                >
                                  <Trash2 className="size-3.5" /> Delete task
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>

                        {/* Optional Description snippet */}
                        {task?.description && (
                          <p className="mt-1.5 pl-7 text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                            {task.description}
                          </p>
                        )}

                        {/* Card Footer: Due Date + Comments + Assignee Stack */}
                        <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <DueDateBadge task={task} />

                            {comments.length > 0 && (
                              <span
                                className="inline-flex items-center gap-1 rounded-md bg-purple-50 text-[#4A1D96] border border-purple-200/70 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900 px-1.5 py-0.5 text-[11px] font-medium"
                                title={`${comments.length} comment${comments.length === 1 ? "" : "s"}`}
                              >
                                <MessageSquare className="size-3" />
                                {comments.length}
                              </span>
                            )}
                          </div>

                          {/* Assignees */}
                          {assignees.length > 0 ? (
                            <div className="flex -space-x-1.5 overflow-hidden shrink-0">
                              {assignees
                                .slice(0, 3)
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
                              {assignees.length > 3 && (
                                <Avatar
                                  size="sm"
                                  className="size-6 ring-2 ring-card"
                                >
                                  <AvatarFallback className="bg-muted text-muted-foreground text-[9px] font-semibold">
                                    +{assignees.length - 3}
                                  </AvatarFallback>
                                </Avatar>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">
                              Unassigned
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}

                {/* Inline Quick-Add Composer */}
                {quickAddOpen[col.key] ? (
                  <form
                    onSubmit={(e) => handleQuickAddSubmit(e, col.key)}
                    className="rounded-xl border border-[#4A1D96] bg-card p-2.5 shadow-xs space-y-2"
                  >
                    <Input
                      autoFocus
                      value={quickAddTitle[col.key]}
                      onChange={(e) =>
                        setQuickAddTitle((prev) => ({
                          ...prev,
                          [col.key]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setQuickAddOpen((prev) => ({
                            ...prev,
                            [col.key]: false,
                          }));
                        }
                      }}
                      placeholder={`Task title for ${col.title}...`}
                      className="h-8 text-xs"
                      disabled={quickAddSubmitting[col.key]}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddOpen((prev) => ({
                            ...prev,
                            [col.key]: false,
                          }));
                          onOpenNewTaskModal(col.status);
                        }}
                        className="text-[11px] font-medium text-[#4A1D96] hover:underline"
                      >
                        Full form...
                      </button>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() =>
                            setQuickAddOpen((prev) => ({
                              ...prev,
                              [col.key]: false,
                            }))
                          }
                          disabled={quickAddSubmitting[col.key]}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="xs"
                          disabled={
                            !quickAddTitle[col.key]?.trim() ||
                            quickAddSubmitting[col.key]
                          }
                          className="bg-[#4A1D96] hover:bg-[#3d177d] text-white"
                        >
                          {quickAddSubmitting[col.key] ? "Adding..." : "Add"}
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setQuickAddOpen((prev) => ({ ...prev, [col.key]: true }))
                    }
                    className={`flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${theme.quickAddBtn}`}
                  >
                    <Plus className="size-3.5" /> Add task
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </TooltipProvider>
  );
};
