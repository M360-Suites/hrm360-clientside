import * as React from "react";
import {
  FolderKanban,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getAssignees, getProjectAccent, getProjectId } from "../utils";

interface ProjectSidebarProps {
  projects: any[];
  selectedProject: any | null;
  isLoading: boolean;
  isAdmin: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectProject: (project: any) => void;
  onCreateProject: () => void;
  onEditProject: (project: any) => void;
  onDeleteProject: (project: any) => void;
  onReorderProjects: (newProjects: any[]) => void;
  onResetOrder: () => void;
}

export const ProjectSidebar: React.FC<ProjectSidebarProps> = ({
  projects,
  selectedProject,
  isLoading,
  isAdmin,
  collapsed,
  onToggleCollapse,
  onSelectProject,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onReorderProjects,
  onResetOrder,
}) => {
  const [draggedIdx, setDraggedIdx] = React.useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = React.useState<number | null>(null);

  const selectedId = getProjectId(selectedProject);

  const handleMoveProject = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= projects.length || fromIdx === toIdx) return;
    const next = [...projects];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onReorderProjects(next);
  };

  if (collapsed) {
    return (
      <TooltipProvider delayDuration={150}>
        <aside
          aria-label="Projects rail"
          className="hidden lg:flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-2.5 h-fit w-14 shrink-0"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onToggleCollapse}
                aria-label="Expand project sidebar"
              >
                <PanelLeftOpen className="size-4 text-muted-foreground" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand Projects ( [ )</TooltipContent>
          </Tooltip>

          <div className="w-full h-px bg-border my-0.5" />

          <div className="flex flex-col gap-1.5 w-full items-center">
            {projects.map((project, idx) => {
              const pid = getProjectId(project) || String(idx);
              const isActive = pid === selectedId;
              const title =
                project?.title || project?.name || "Untitled Project";
              const accent = getProjectAccent(idx);
              return (
                <Tooltip key={pid}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onSelectProject(project)}
                      className={`size-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring border ${
                        isActive
                          ? "bg-[#4A1D96] text-white border-[#4A1D96]"
                          : `${accent.softBg} hover:opacity-90`
                      }`}
                      aria-label={title}
                    >
                      {title.slice(0, 2).toUpperCase()}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{title}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={onCreateProject}
                className="mt-1 border-dashed border-[#4A1D96]/40 text-[#4A1D96] hover:bg-[#4A1D96]/10"
                aria-label="Create new project"
              >
                <Plus className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">New Project</TooltipContent>
          </Tooltip>
        </aside>
      </TooltipProvider>
    );
  }

  return (
    <aside
      aria-label="Projects navigation"
      className="flex flex-col rounded-2xl border border-border bg-card p-3.5 shadow-2xs h-fit w-full lg:w-64 shrink-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex size-6 items-center justify-center rounded-lg bg-purple-100 text-[#4A1D96] dark:bg-purple-950/60 dark:text-purple-300 shrink-0">
            <FolderKanban className="size-3.5" />
          </span>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground truncate">
            Projects
          </h3>
          <span className="inline-flex items-center justify-center rounded-full bg-purple-100 text-[#4A1D96] dark:bg-purple-950/60 dark:text-purple-300 px-1.5 py-0.5 text-[10px] font-semibold">
            {projects.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {!isAdmin && projects.length > 1 && (
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={onResetOrder}
                    aria-label="Reset project order"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="size-3" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Reset personal order</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onCreateProject}
            aria-label="New project"
            className="text-[#4A1D96] hover:bg-[#4A1D96]/10"
          >
            <Plus className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onToggleCollapse}
            aria-label="Collapse project sidebar"
            className="hidden lg:inline-flex text-muted-foreground hover:text-foreground"
          >
            <PanelLeftClose className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Loading skeleton */}
      {isLoading && projects.length === 0 ? (
        <div className="space-y-2 py-1">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-11 w-full rounded-xl" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-4 text-center my-1">
          <p className="text-xs font-medium text-foreground">No projects yet</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Create your first project to start organizing tasks.
          </p>
          <Button
            size="sm"
            onClick={onCreateProject}
            className="mt-3 w-full bg-[#4A1D96] hover:bg-[#3d177d] text-white"
          >
            <Plus className="size-3.5" /> Create project
          </Button>
        </div>
      ) : (
        /* Responsive list: horizontal scroll on mobile, vertical stack on desktop */
        <div
          role="listbox"
          aria-label="Project list"
          className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:pb-0 ios-scroll"
        >
          {projects.map((project: any, idx: number) => {
            const projectId = getProjectId(project) || String(idx);
            const isActive = projectId === selectedId;
            const assignees = getAssignees(project);
            const accent = getProjectAccent(idx);
            const isDragTarget =
              dragOverIdx === idx && draggedIdx !== null && draggedIdx !== idx;

            return (
              <div
                key={projectId}
                role="option"
                aria-selected={isActive}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  setDraggedIdx(idx);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (dragOverIdx !== idx) setDragOverIdx(idx);
                }}
                onDragLeave={() => {
                  if (dragOverIdx === idx) setDragOverIdx(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (draggedIdx !== null && draggedIdx !== idx) {
                    handleMoveProject(draggedIdx, idx);
                  }
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                }}
                onKeyDown={(e) => {
                  if (e.altKey && e.key === "ArrowUp") {
                    e.preventDefault();
                    handleMoveProject(idx, idx - 1);
                  } else if (e.altKey && e.key === "ArrowDown") {
                    e.preventDefault();
                    handleMoveProject(idx, idx + 1);
                  }
                }}
                className={`group relative flex items-center min-w-[200px] lg:min-w-0 lg:w-full rounded-xl border text-xs transition-all select-none ${
                  isDragTarget
                    ? "border-[#4A1D96] ring-2 ring-[#4A1D96]/20"
                    : isActive
                      ? "bg-[#4A1D96] text-white border-[#4A1D96] shadow-2xs"
                      : "bg-background border-border/60 hover:border-border hover:bg-muted/60 text-foreground"
                }`}
              >
                <span
                  className={`pl-2 cursor-grab active:cursor-grabbing ${
                    isActive
                      ? "text-white/60"
                      : "text-muted-foreground/50 group-hover:text-muted-foreground"
                  }`}
                  title="Drag to reorder (or Alt+Up/Down)"
                >
                  <GripVertical className="size-3.5" />
                </span>

                <button
                  type="button"
                  onClick={() => onSelectProject(project)}
                  className="min-w-0 flex-1 text-left px-2 py-2 focus-visible:outline-none"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`size-2 rounded-full shrink-0 ${
                        isActive ? "bg-emerald-300" : accent.dot
                      }`}
                    />
                    <span className="block font-medium truncate leading-snug">
                      {project?.title || project?.name || "Untitled Project"}
                    </span>
                  </div>
                  <span
                    className={`mt-0.5 pl-4 flex items-center gap-1 text-[10px] ${
                      isActive ? "text-white/75" : "text-muted-foreground"
                    }`}
                  >
                    <Users className="size-2.5" />
                    {assignees.length} member{assignees.length === 1 ? "" : "s"}
                  </span>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={(e) => e.stopPropagation()}
                      aria-label="Project options"
                      className={`mr-1.5 rounded-lg p-1 transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isActive
                          ? "text-white/80 hover:bg-white/15"
                          : "text-muted-foreground opacity-70 group-hover:opacity-100 hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <MoreHorizontal className="size-3.5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => onEditProject(project)}>
                      <Pencil className="size-3.5" /> Edit project
                    </DropdownMenuItem>
                    {idx > 0 && (
                      <DropdownMenuItem
                        onClick={() => handleMoveProject(idx, idx - 1)}
                      >
                        Move up
                      </DropdownMenuItem>
                    )}
                    {idx < projects.length - 1 && (
                      <DropdownMenuItem
                        onClick={() => handleMoveProject(idx, idx + 1)}
                      >
                        Move down
                      </DropdownMenuItem>
                    )}
                    {isAdmin && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => onDeleteProject(project)}
                        >
                          <Trash2 className="size-3.5" /> Delete project
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Add Button */}
      {projects.length > 0 && (
        <button
          type="button"
          onClick={onCreateProject}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#4A1D96]/35 bg-purple-50/50 dark:bg-purple-950/20 py-2 text-xs font-semibold text-[#4A1D96] dark:text-purple-300 transition-colors hover:bg-purple-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="size-3.5" /> New project
        </button>
      )}
    </aside>
  );
};
