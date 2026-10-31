import * as React from "react";
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  LayoutGrid,
  List,
  PanelLeft,
  Plus,
  Search,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  type DueFilter,
  type ViewMode,
  getProjectId,
  getTaskId,
  mapTaskToColumnKey,
} from "../utils";
import { StatusIcon } from "./KanbanBoard";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface TaskCommandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: any[];
  tasks: any[];
  viewMode: ViewMode;
  onlyMyTasks: boolean;
  onSetViewMode: (mode: ViewMode) => void;
  onToggleSidebar: () => void;
  onToggleOnlyMyTasks: () => void;
  onSetDueFilter: (filter: DueFilter) => void;
  onCreateTask: () => void;
  onCreateProject: () => void;
  onSelectProject: (project: any) => void;
  onSelectTask: (task: any) => void;
}

export const TaskCommandDialog: React.FC<TaskCommandDialogProps> = ({
  open,
  onOpenChange,
  projects,
  tasks,
  viewMode,
  onlyMyTasks,
  onSetViewMode,
  onToggleSidebar,
  onToggleOnlyMyTasks,
  onSetDueFilter,
  onCreateTask,
  onCreateProject,
  onSelectProject,
  onSelectTask,
}) => {
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const items = React.useMemo<CommandItem[]>(() => {
    const closeAndRun = (fn: () => void) => () => {
      onOpenChange(false);
      fn();
    };

    const actions: CommandItem[] = [
      {
        id: "act-new-task",
        group: "Quick Actions",
        label: "Create new task",
        shortcut: "C",
        icon: <Plus className="size-4 text-[#4A1D96]" />,
        onSelect: closeAndRun(onCreateTask),
      },
      {
        id: "act-new-project",
        group: "Quick Actions",
        label: "Create new project",
        icon: <FolderKanban className="size-4 text-[#4A1D96]" />,
        onSelect: closeAndRun(onCreateProject),
      },
      {
        id: "act-switch-view",
        group: "View & Layout",
        label:
          viewMode === "board"
            ? "Switch to List view"
            : "Switch to Kanban Board view",
        shortcut: "V",
        icon:
          viewMode === "board" ? (
            <List className="size-4 text-muted-foreground" />
          ) : (
            <LayoutGrid className="size-4 text-muted-foreground" />
          ),
        onSelect: closeAndRun(() =>
          onSetViewMode(viewMode === "board" ? "list" : "board")
        ),
      },
      {
        id: "act-toggle-sidebar",
        group: "View & Layout",
        label: "Toggle projects sidebar",
        shortcut: "[",
        icon: <PanelLeft className="size-4 text-muted-foreground" />,
        onSelect: closeAndRun(onToggleSidebar),
      },
      {
        id: "filter-my-tasks",
        group: "Filters",
        label: onlyMyTasks ? "Show all team tasks" : "Filter: Assigned to me",
        shortcut: "M",
        icon: <UserCheck className="size-4 text-muted-foreground" />,
        onSelect: closeAndRun(onToggleOnlyMyTasks),
      },
      {
        id: "filter-overdue",
        group: "Filters",
        label: "Filter: Overdue tasks",
        icon: <Clock className="size-4 text-rose-500" />,
        onSelect: closeAndRun(() => onSetDueFilter("overdue")),
      },
      {
        id: "filter-clear",
        group: "Filters",
        label: "Filter: Show all due dates",
        icon: <CheckCircle2 className="size-4 text-emerald-500" />,
        onSelect: closeAndRun(() => onSetDueFilter("all")),
      },
    ];

    const projectItems: CommandItem[] = projects.map((p: any, i: number) => ({
      id: `proj-${getProjectId(p) || i}`,
      group: "Switch Project",
      label: p?.title || p?.name || "Untitled Project",
      icon: <FolderKanban className="size-4 text-muted-foreground" />,
      onSelect: closeAndRun(() => onSelectProject(p)),
    }));

    const taskItems: CommandItem[] = tasks.slice(0, 20).map((t: any, i: number) => {
      const colKey = mapTaskToColumnKey(t);
      return {
        id: `task-${getTaskId(t) || i}`,
        group: "Inspect Task",
        label: t?.title || t?.name || "Untitled Task",
        icon: <StatusIcon columnKey={colKey} className="size-4" />,
        onSelect: closeAndRun(() => onSelectTask(t)),
      };
    });

    const all = [...actions, ...projectItems, ...taskItems];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [
    projects,
    tasks,
    viewMode,
    onlyMyTasks,
    query,
    onOpenChange,
    onCreateTask,
    onCreateProject,
    onSetViewMode,
    onToggleSidebar,
    onToggleOnlyMyTasks,
    onSetDueFilter,
    onSelectProject,
    onSelectTask,
  ]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (items.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[activeIndex]?.onSelect();
    }
  };

  // Group items for display while keeping flat index
  const grouped = React.useMemo(() => {
    const map = new Map<string, { item: CommandItem; flatIdx: number }[]>();
    items.forEach((item, flatIdx) => {
      const list = map.get(item.group) || [];
      list.push({ item, flatIdx });
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [items]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-lg p-0 overflow-hidden gap-0"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Command Palette</DialogTitle>
          <DialogDescription>
            Search tasks, switch projects, or run workspace shortcuts.
          </DialogDescription>
        </DialogHeader>

        {/* Search Input Bar */}
        <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
          <Search className="size-4 text-muted-foreground shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, task title, or project name..."
            className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {grouped.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No matching commands or tasks found.
            </div>
          ) : (
            grouped.map(([groupName, entries]) => (
              <div key={groupName} className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {groupName}
                </p>
                {entries.map(({ item, flatIdx }) => {
                  const isSelected = flatIdx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={item.onSelect}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? "bg-[#4A1D96] text-white"
                          : "text-foreground hover:bg-muted"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={
                            isSelected ? "[&_svg]:!text-white" : undefined
                          }
                        >
                          {item.icon}
                        </span>
                        <span className="truncate font-medium">
                          {item.label}
                        </span>
                      </div>
                      {item.shortcut && (
                        <kbd
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-mono shrink-0 ${
                            isSelected
                              ? "border-white/30 bg-white/15 text-white"
                              : "border-border bg-muted text-muted-foreground"
                          }`}
                        >
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border bg-muted/30 px-3.5 py-2 flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Sparkles className="size-3 text-[#4A1D96]" />
            Use ↑↓ arrows and Enter to select
          </span>
          <span>Ctrl+K / Cmd+K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
};

