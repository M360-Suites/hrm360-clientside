import * as React from "react";
import { Check, Search, Users, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  COLUMNS,
  type TaskStatus,
  getAssignees,
  getInitials,
  getTaskDate,
  getTodayDateInput,
  mapTaskToStatusLabel,
} from "../utils";

/* -------------------------------------------------------------------------- */
/*                    Reusable Team Member Multi-Select                       */
/* -------------------------------------------------------------------------- */
interface TeamMemberPickerProps {
  employees: any[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
}

const TeamMemberPicker: React.FC<TeamMemberPickerProps> = ({
  employees,
  selectedIds,
  onChange,
}) => {
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e: any) => {
      const label = `${e?.name || ""} ${e?.email || ""} ${e?.role || ""}`.toLowerCase();
      return label.includes(q);
    });
  }, [employees, search]);

  const toggleId = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-medium text-foreground flex items-center gap-1.5">
          <Users className="size-3.5 text-muted-foreground" />
          Assign Team Members ({selectedIds.length})
        </Label>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] text-muted-foreground hover:text-foreground"
          >
            Clear all
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search employees by name or email..."
          className="h-8 pl-8 text-xs"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      <div className="max-h-40 overflow-y-auto rounded-xl border border-border bg-muted/20 p-1.5 divide-y divide-border/40">
        {filtered.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No matching team members found.
          </p>
        ) : (
          filtered.map((emp: any, idx: number) => {
            const id = String(emp?._id || emp?.id || idx);
            const name = emp?.name || emp?.fullName || emp?.email || "Employee";
            const isSelected = selectedIds.includes(id);

            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleId(id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  isSelected
                    ? "bg-[#4A1D96]/10 text-foreground font-medium"
                    : "hover:bg-muted text-foreground"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar size="sm" className="size-5">
                    <AvatarFallback className="bg-[#4A1D96]/15 text-[#4A1D96] text-[9px] font-bold">
                      {getInitials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate leading-tight">{name}</p>
                    {emp?.email && (
                      <p className="text-[10px] text-muted-foreground truncate">
                        {emp.email}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                    isSelected
                      ? "border-[#4A1D96] bg-[#4A1D96] text-white"
                      : "border-border bg-background"
                  }`}
                >
                  {isSelected && <Check className="size-2.5" />}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                          Create / Edit Project Modal                       */
/* -------------------------------------------------------------------------- */
interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialProject?: any | null;
  employees: any[];
  onSubmit: (payload: {
    title: string;
    startDate: string;
    dueDate: string;
    team: string[];
  }) => Promise<void>;
}

export const ProjectFormDialog: React.FC<ProjectFormDialogProps> = ({
  open,
  onOpenChange,
  initialProject,
  employees,
  onSubmit,
}) => {
  const isEditing = Boolean(initialProject);
  const [title, setTitle] = React.useState("");
  const [startDate, setStartDate] = React.useState(getTodayDateInput());
  const [dueDate, setDueDate] = React.useState("");
  const [team, setTeam] = React.useState<string[]>([]);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      if (initialProject) {
        setTitle(initialProject?.title || initialProject?.name || "");
        setStartDate(
          initialProject?.startDate
            ? String(initialProject.startDate).slice(0, 10)
            : getTodayDateInput()
        );
        setDueDate(
          getTaskDate(initialProject)
            ? String(getTaskDate(initialProject)).slice(0, 10)
            : ""
        );
        const existingMembers = getAssignees(initialProject)
          .map((m: any) => (typeof m === "string" ? m : m?._id || m?.id))
          .filter(Boolean);
        setTeam(existingMembers);
      } else {
        setTitle("");
        setStartDate(getTodayDateInput());
        setDueDate("");
        setTeam([]);
      }
    }
  }, [open, initialProject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        startDate: startDate || getTodayDateInput(),
        dueDate,
        team,
      });
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Project" : "Create New Project"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update project timeline, title, and assigned team members."
              : "Set up a workspace project to organize tasks and track team progress."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="project-title">Project Title *</Label>
            <Input
              id="project-title"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q4 Product Launch"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="project-start-date">Start Date</Label>
              <Input
                id="project-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="project-due-date">Target Due Date *</Label>
              <Input
                id="project-due-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <TeamMemberPicker
            employees={employees}
            selectedIds={team}
            onChange={setTeam}
          />

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!title.trim() || !dueDate || submitting}
              className="bg-[#4A1D96] hover:bg-[#3d177d] text-white"
            >
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/* -------------------------------------------------------------------------- */
/*                           Create / Edit Task Modal                         */
/* -------------------------------------------------------------------------- */
interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTask?: any | null;
  defaultStatus?: TaskStatus;
  employees: any[];
  onSubmit: (payload: {
    title: string;
    description: string;
    startDate: string;
    dueDate: string;
    status: TaskStatus;
    team: string[];
  }) => Promise<void>;
}

export const TaskFormDialog: React.FC<TaskFormDialogProps> = ({
  open,
  onOpenChange,
  initialTask,
  defaultStatus = "Pending",
  employees,
  onSubmit,
}) => {
  const isEditing = Boolean(initialTask);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [startDate, setStartDate] = React.useState(getTodayDateInput());
  const [dueDate, setDueDate] = React.useState("");
  const [status, setStatus] = React.useState<TaskStatus>(defaultStatus);
  const [team, setTeam] = React.useState<string[]>([]);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      if (initialTask) {
        setTitle(initialTask?.title || initialTask?.name || "");
        setDescription(initialTask?.description || "");
        setStartDate(
          initialTask?.startDate
            ? String(initialTask.startDate).slice(0, 10)
            : getTodayDateInput()
        );
        setDueDate(
          getTaskDate(initialTask)
            ? String(getTaskDate(initialTask)).slice(0, 10)
            : getTodayDateInput()
        );
        setStatus(mapTaskToStatusLabel(initialTask));
        const existingMembers = getAssignees(initialTask)
          .map((m: any) => (typeof m === "string" ? m : m?._id || m?.id))
          .filter(Boolean);
        setTeam(existingMembers);
      } else {
        setTitle("");
        setDescription("");
        setStartDate(getTodayDateInput());
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);
        setDueDate(nextWeek.toISOString().slice(0, 10));
        setStatus(defaultStatus);
        setTeam([]);
      }
    }
  }, [open, initialTask, defaultStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        startDate: startDate || getTodayDateInput(),
        dueDate,
        status,
        team,
      });
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Task" : "Create New Task"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update task scope, status, and due date."
              : "Add a new task to the current project board."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Task Title *</Label>
            <Input
              id="task-title"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Description</Label>
            <Textarea
              id="task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context, links, or acceptance criteria..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {COLUMNS.map((c) => (
                  <option
                    key={c.key}
                    value={c.status}
                    className="bg-popover text-popover-foreground"
                  >
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-start-date">Start Date</Label>
              <Input
                id="task-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-due-date">Due Date *</Label>
              <Input
                id="task-due-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {!isEditing && (
            <TeamMemberPicker
              employees={employees}
              selectedIds={team}
              onChange={setTeam}
            />
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!title.trim() || !dueDate || submitting}
              className="bg-[#4A1D96] hover:bg-[#3d177d] text-white"
            >
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/* -------------------------------------------------------------------------- */
/*                       Confirm Destructive Action Modal                     */
/* -------------------------------------------------------------------------- */
interface ConfirmDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
}

export const ConfirmDeleteDialog: React.FC<ConfirmDeleteDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  onConfirm,
}) => {
  const [busy, setBusy] = React.useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              handleConfirm();
            }}
          >
            {busy ? "Deleting..." : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

