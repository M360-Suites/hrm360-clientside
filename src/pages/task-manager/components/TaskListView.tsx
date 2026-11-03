import * as React from "react";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  type SortField,
  type TaskStatus,
  getAssignees,
  getAvatarColorClass,
  getComments,
  getTaskId,
  mapTaskToColumnKey,
  resolvePerson,
} from "../utils";
import { DueDateBadge, StatusIcon } from "./KanbanBoard";

interface TaskListViewProps {
  columns: Record<ColumnKey, any[]>;
  employees: any[];
  isLoading: boolean;
  selectedTaskId: string | null;
  sortBy: SortField;
  sortAsc: boolean;
  onSortChange: (field: SortField) => void;
  onSelectTask: (task: any) => void;
  onStatusChange: (task: any, newStatus: TaskStatus) => void;
  onInlineTitleSave: (task: any, newTitle: string) => Promise<void>;
  onBulkStatusChange: (taskIds: string[], newStatus: TaskStatus) => Promise<void>;
  onBulkDelete: (taskIds: string[]) => void;
  onOpenNewTaskModal: (defaultStatus?: TaskStatus) => void;
  onEditTask: (task: any) => void;
  onDeleteTask: (task: any) => void;
}

export const TaskListView: React.FC<TaskListViewProps> = ({
  columns,
  employees,
  isLoading,
  selectedTaskId,
  sortBy,
  sortAsc,
  onSortChange,
  onSelectTask,
  onStatusChange,
  onInlineTitleSave,
  onBulkStatusChange,
  onBulkDelete,
  onOpenNewTaskModal,
  onEditTask,
  onDeleteTask,
}) => {
  const [collapsedGroups, setCollapsedGroups] = React.useState<
    Record<ColumnKey, boolean>
  >({
    pending: false,
    inProgress: false,
    completed: false,
  });

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [editingTaskId, setEditingTaskId] = React.useState<string | null>(null);
  const [editingTitle, setEditingTitle] = React.useState<string>("");

  const allTasks = React.useMemo(
    () => [
      ...columns.pending,
      ...columns.inProgress,
      ...columns.completed,
    ],
    [columns]
  );

  // Prune selection when tasks change
  React.useEffect(() => {
    const validIds = new Set(allTasks.map((t) => getTaskId(t)).filter(Boolean));
    setSelectedIds((prev) => {
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [allTasks]);

  const toggleGroup = (key: ColumnKey) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleTaskSelect = (taskId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  };

  const toggleGroupSelect = (items: any[], checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      items.forEach((t) => {
        const id = getTaskId(t);
        if (!id) return;
        if (checked) next.add(id);
        else next.delete(id);
      });
      return next;
    });
  };

  const startInlineEdit = (task: any) => {
    setEditingTaskId(getTaskId(task));
    setEditingTitle(task?.title || task?.name || "");
  };

  const commitInlineEdit = async (task: any) => {
    const trimmed = editingTitle.trim();
    setEditingTaskId(null);
    if (!trimmed || trimmed === (task?.title || task?.name)) return;
    await onInlineTitleSave(task, trimmed);
  };

  if (isLoading && allTasks.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="border-b border-border bg-muted/40 px-4 py-2.5 flex items-center justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="divide-y divide-border p-3 space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (allTasks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
        <p className="text-sm font-semibold text-foreground">
          No tasks match the current view
        </p>
        <p className="mt-1 text-xs text-muted-foreground max-w-md mx-auto">
          Create a new task or clear your search and status filters to see all project tasks.
        </p>
        <Button
          size="sm"
          onClick={() => onOpenNewTaskModal("Pending")}
          className="mt-4 bg-[#4A1D96] hover:bg-[#3d177d] text-white"
        >
          <Plus className="size-3.5" /> New task
        </Button>
      </div>
    );
  }

  const allSelected =
    allTasks.length > 0 &&
    allTasks.every((t) => selectedIds.has(getTaskId(t)));

  return (
    <TooltipProvider delayDuration={150}>
      <div className="relative space-y-3">
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
          {/* Table Column Header */}
          <div className="grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_minmax(200px,1fr)_130px_130px_110px_40px] items-center gap-3 border-b border-border bg-purple-50/40 dark:bg-purple-950/20 px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <div className="flex items-center">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(checked) =>
                  toggleGroupSelect(allTasks, Boolean(checked))
                }
                aria-label="Select all tasks"
              />
            </div>

            <button
              type="button"
              onClick={() => onSortChange("title")}
              className="flex items-center gap-1 text-left hover:text-foreground transition-colors"
            >
              <span>Task</span>
              <ArrowUpDown
                className={`size-3 ${
                  sortBy === "title" ? "text-[#4A1D96]" : "opacity-50"
                }`}
              />
              {sortBy === "title" && (
                <span className="text-[10px] text-[#4A1D96] lowercase">
                  ({sortAsc ? "a-z" : "z-a"})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSortChange("status")}
              className="hidden sm:flex items-center gap-1 text-left hover:text-foreground transition-colors"
            >
              <span>Status</span>
              <ArrowUpDown
                className={`size-3 ${
                  sortBy === "status" ? "text-[#4A1D96]" : "opacity-50"
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => onSortChange("dueDate")}
              className="hidden sm:flex items-center gap-1 text-left hover:text-foreground transition-colors"
            >
              <span>Due date</span>
              <ArrowUpDown
                className={`size-3 ${
                  sortBy === "dueDate" ? "text-[#4A1D96]" : "opacity-50"
                }`}
              />
            </button>

            <div className="hidden sm:block">Assignees</div>
            <div className="text-right">
              <span className="sr-only">Actions</span>
            </div>
          </div>

          {/* Status Groups */}
          <div className="divide-y divide-border">
            {COLUMNS.map((col) => {
              const items = columns[col.key] || [];
              const isCollapsed = collapsedGroups[col.key];
              const theme = COLUMN_THEMES[col.key];
              const groupSelected =
                items.length > 0 &&
                items.every((t) => selectedIds.has(getTaskId(t)));

              return (
                <div key={col.key} className="bg-card">
                  {/* Group Header Bar */}
                  <div
                    className={`flex items-center justify-between gap-2 px-3.5 py-2 border-b border-border/50 ${theme.leftBorder} ${theme.headerBg}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Checkbox
                        checked={groupSelected}
                        disabled={items.length === 0}
                        onCheckedChange={(checked) =>
                          toggleGroupSelect(items, Boolean(checked))
                        }
                        aria-label={`Select all ${col.title} tasks`}
                      />
                      <button
                        type="button"
                        onClick={() => toggleGroup(col.key)}
                        className="flex items-center gap-1.5 text-xs font-semibold text-foreground hover:text-[#4A1D96] transition-colors"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="size-3.5 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-3.5 text-muted-foreground" />
                        )}
                        <StatusIcon columnKey={col.key} className="size-3.5" />
                        <span>{col.title}</span>
                        <span
                          className={`ml-1 rounded-full border px-1.5 py-0.2 text-[10px] font-semibold ${theme.badgeBg}`}
                        >
                          {items.length}
                        </span>
                      </button>
                    </div>

                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => onOpenNewTaskModal(col.status)}
                      className={theme.quickAddBtn}
                    >
                      <Plus className="size-3" /> Add task
                    </Button>
                  </div>

                  {/* Group Rows */}
                  {!isCollapsed && (
                    <div className="divide-y divide-border/60">
                      {items.length === 0 ? (
                        <div className="px-9 py-3 text-xs text-muted-foreground italic">
                          No tasks in {col.title.toLowerCase()}
                        </div>
                      ) : (
                        items.map((task: any, idx: number) => {
                          const taskId = getTaskId(task) || `${col.key}-${idx}`;
                          const isChecked = selectedIds.has(taskId);
                          const isInspectorActive = selectedTaskId === taskId;
                          const isEditing = editingTaskId === taskId;
                          const assignees = getAssignees(task);
                          const comments = getComments(task);
                          const colKey = mapTaskToColumnKey(task);
                          const rowTheme = COLUMN_THEMES[colKey];
                          const isDone = colKey === "completed";

                          return (
                            <div
                              key={taskId}
                              onClick={() => {
                                if (!isEditing) onSelectTask(task);
                              }}
                              className={`group grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_minmax(200px,1fr)_130px_130px_110px_40px] items-center gap-3 px-3.5 py-2.5 text-xs transition-colors cursor-pointer ${
                                isInspectorActive
                                  ? "bg-[#4A1D96]/[0.06]"
                                  : isChecked
                                    ? "bg-[#4A1D96]/[0.04]"
                                    : "hover:bg-muted/40"
                              }`}
                            >
                              {/* Row Checkbox */}
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center"
                              >
                                <Checkbox
                                  checked={isChecked}
                                  onCheckedChange={(checked) =>
                                    toggleTaskSelect(taskId, Boolean(checked))
                                  }
                                  aria-label={`Select ${task?.title || "task"}`}
                                />
                              </div>

                              {/* Title + Inline Edit + Mobile Metadata */}
                              <div className="min-w-0 flex flex-col gap-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  {/* Mobile status icon */}
                                  <span
                                    className="sm:hidden shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <StatusIcon
                                      columnKey={colKey}
                                      className="size-3.5"
                                    />
                                  </span>

                                  {isEditing ? (
                                    <div
                                      onClick={(e) => e.stopPropagation()}
                                      className="flex items-center gap-1 flex-1"
                                    >
                                      <Input
                                        autoFocus
                                        value={editingTitle}
                                        onChange={(e) =>
                                          setEditingTitle(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            e.preventDefault();
                                            commitInlineEdit(task);
                                          } else if (e.key === "Escape") {
                                            setEditingTaskId(null);
                                          }
                                        }}
                                        onBlur={() => commitInlineEdit(task)}
                                        className="h-7 text-xs py-0.5 px-2"
                                      />
                                      <Button
                                        type="button"
                                        size="icon-xs"
                                        variant="ghost"
                                        onClick={() => commitInlineEdit(task)}
                                      >
                                        <Check className="size-3 text-emerald-600" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <>
                                      <span
                                        onDoubleClick={(e) => {
                                          e.stopPropagation();
                                          startInlineEdit(task);
                                        }}
                                        className={`font-medium truncate ${
                                          isDone
                                            ? "line-through text-muted-foreground"
                                            : "text-foreground"
                                        }`}
                                      >
                                        {task?.title ||
                                          task?.name ||
                                          "Untitled Task"}
                                      </span>

                                      {comments.length > 0 && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-purple-50 text-[#4A1D96] border border-purple-200/70 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900 px-1.5 py-0.5 text-[10px] font-medium shrink-0">
                                          <MessageSquare className="size-2.5" />
                                          {comments.length}
                                        </span>
                                      )}

                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          startInlineEdit(task);
                                        }}
                                        aria-label="Rename task inline"
                                        className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-opacity shrink-0"
                                      >
                                        <Pencil className="size-3" />
                                      </button>
                                    </>
                                  )}
                                </div>

                                {/* Mobile-only compact metadata row */}
                                <div className="flex sm:hidden items-center gap-2 flex-wrap">
                                  <DueDateBadge task={task} />
                                  {assignees.length > 0 && (
                                    <span className="text-[10px] text-muted-foreground">
                                      · {assignees.length} assignee
                                      {assignees.length === 1 ? "" : "s"}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Status Dropdown Pill (Desktop) */}
                              <div
                                className="hidden sm:flex items-center"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      type="button"
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${rowTheme.pillBg}`}
                                    >
                                      <StatusIcon
                                        columnKey={colKey}
                                        className="size-3.5"
                                      />
                                      <span className="truncate">
                                        {col.title}
                                      </span>
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="start">
                                    <DropdownMenuLabel>
                                      Change status
                                    </DropdownMenuLabel>
                                    {COLUMNS.map((targetCol) => (
                                      <DropdownMenuItem
                                        key={targetCol.key}
                                        disabled={targetCol.key === colKey}
                                        onClick={() =>
                                          onStatusChange(
                                            task,
                                            targetCol.status
                                          )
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
                              </div>

                              {/* Due Date Column (Desktop) */}
                              <div className="hidden sm:flex items-center">
                                <DueDateBadge task={task} />
                              </div>

                              {/* Assignees Column (Desktop) */}
                              <div className="hidden sm:flex items-center">
                                {assignees.length > 0 ? (
                                  <div className="flex -space-x-1.5 overflow-hidden">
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
                                  <span className="text-[11px] text-muted-foreground">
                                    —
                                  </span>
                                )}
                              </div>

                              {/* Row Actions Menu */}
                              <div
                                className="flex items-center justify-end"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      aria-label="Row actions"
                                      className="text-muted-foreground hover:text-foreground"
                                    >
                                      <MoreHorizontal className="size-3.5" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    className="w-44"
                                  >
                                    <DropdownMenuItem
                                      onClick={() => onSelectTask(task)}
                                    >
                                      <MessageSquare className="size-3.5" />{" "}
                                      Open details
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => startInlineEdit(task)}
                                    >
                                      <Pencil className="size-3.5" /> Rename
                                      inline
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => onEditTask(task)}
                                    >
                                      <Pencil className="size-3.5" /> Edit full
                                      task
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuLabel>
                                      Move status
                                    </DropdownMenuLabel>
                                    {COLUMNS.map((c) => (
                                      <DropdownMenuItem
                                        key={c.key}
                                        disabled={c.key === colKey}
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
                                      <Trash2 className="size-3.5" /> Delete
                                      task
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div
            role="region"
            aria-label="Bulk task actions"
            className="sticky bottom-4 z-30 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#4A1D96]/30 bg-card px-4 py-2.5 shadow-lg ring-1 ring-black/5"
          >
            <div className="flex items-center gap-2">
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#4A1D96] text-[11px] font-semibold text-white">
                {selectedIds.size}
              </span>
              <span className="text-xs font-medium text-foreground">
                selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="ml-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" /> Clear
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {COLUMNS.map((c) => (
                <Button
                  key={c.key}
                  variant="outline"
                  size="xs"
                  onClick={async () => {
                    const ids = Array.from(selectedIds);
                    await onBulkStatusChange(ids, c.status);
                    setSelectedIds(new Set());
                  }}
                >
                  <StatusIcon columnKey={c.key} className="size-3" />
                  {c.title}
                </Button>
              ))}

              <Button
                variant="destructive"
                size="xs"
                onClick={() => {
                  const ids = Array.from(selectedIds);
                  onBulkDelete(ids);
                  setSelectedIds(new Set());
                }}
              >
                <Trash2 className="size-3" /> Delete
              </Button>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
};
