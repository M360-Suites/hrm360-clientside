import * as React from "react";
import {
  AtSign,
  Calendar,
  Check,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
  Users,
} from "lucide-react";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  COLUMNS,
  COLUMN_THEMES,
  type TaskStatus,
  formatFullDate,
  getAssignees,
  getAvatarColorClass,
  getComments,
  getInitials,
  getTaskDate,
  getTaskId,
  mapTaskToColumnKey,
  mapTaskToStatusLabel,
  resolvePerson,
} from "../utils";
import { DueDateBadge, StatusIcon } from "./KanbanBoard";

interface TaskDetailSheetProps {
  task: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: any[];
  currentUserId: string;
  isAdmin: boolean;
  onStatusChange: (task: any, newStatus: TaskStatus) => void;
  onUpdateTaskFields: (
    task: any,
    updates: { title?: string; description?: string; dueDate?: string }
  ) => Promise<void>;
  onAddComment: (
    task: any,
    commentText: string,
    tagIds: string[]
  ) => Promise<void>;
  onDeleteComment: (task: any, commentId: string) => Promise<void>;
  onEditTaskModal: (task: any) => void;
  onDeleteTask: (task: any) => void;
}

export const TaskDetailSheet: React.FC<TaskDetailSheetProps> = ({
  task,
  open,
  onOpenChange,
  employees,
  currentUserId,
  isAdmin,
  onStatusChange,
  onUpdateTaskFields,
  onAddComment,
  onDeleteComment,
  onEditTaskModal,
  onDeleteTask,
}) => {
  const [editingHeader, setEditingHeader] = React.useState(false);
  const [titleDraft, setTitleDraft] = React.useState("");
  const [descDraft, setDescDraft] = React.useState("");
  const [savingFields, setSavingFields] = React.useState(false);

  // Comment composer state
  const [commentText, setCommentText] = React.useState("");
  const [taggedIds, setTaggedIds] = React.useState<string[]>([]);
  const [mentionQuery, setMentionQuery] = React.useState<string | null>(null);
  const [submittingComment, setSubmittingComment] = React.useState(false);

  // Comment delete confirmation
  const [commentToDelete, setCommentToDelete] = React.useState<string | null>(
    null
  );

  const taskId = getTaskId(task);

  React.useEffect(() => {
    if (task) {
      setTitleDraft(task?.title || task?.name || "");
      setDescDraft(task?.description || "");
      setEditingHeader(false);
    }
  }, [taskId, task]);

  if (!task) return null;

  const colKey = mapTaskToColumnKey(task);
  const theme = COLUMN_THEMES[colKey];
  const statusLabel = mapTaskToStatusLabel(task);
  const assignees = getAssignees(task);
  const comments = getComments(task);
  const rawDueDate = getTaskDate(task);
  const dateInputVal = rawDueDate ? String(rawDueDate).slice(0, 10) : "";

  const handleSaveTitleDesc = async () => {
    const trimmedTitle = titleDraft.trim();
    if (!trimmedTitle) return;
    setSavingFields(true);
    try {
      await onUpdateTaskFields(task, {
        title: trimmedTitle,
        description: descDraft.trim(),
      });
      setEditingHeader(false);
    } finally {
      setSavingFields(false);
    }
  };

  const handleDateChange = async (newDate: string) => {
    if (!newDate) return;
    await onUpdateTaskFields(task, { dueDate: newDate });
  };

  const handleCommentChange = (value: string) => {
    setCommentText(value);
    const match = value.match(/@([^\s@]*)$/);
    if (match) {
      setMentionQuery(match[1].toLowerCase());
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (emp: any) => {
    const empName = emp?.name || emp?.email || "User";
    const empId = emp?._id || emp?.id;
    const nextText = commentText.replace(/@([^\s@]*)$/, `@${empName} `);
    setCommentText(nextText);
    if (empId && !taggedIds.includes(empId)) {
      setTaggedIds((prev) => [...prev, empId]);
    }
    setMentionQuery(null);
  };

  const filteredMentions =
    mentionQuery !== null
      ? employees
          .filter((emp: any) => {
            const label =
              `${emp?.name || ""} ${emp?.email || ""}`.toLowerCase();
            return label.includes(mentionQuery);
          })
          .slice(0, 6)
      : [];

  const handleCommentSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || submittingComment) return;

    setSubmittingComment(true);
    try {
      await onAddComment(task, trimmed, taggedIds);
      setCommentText("");
      setTaggedIds([]);
      setMentionQuery(null);
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className={`w-full sm:max-w-lg p-0 flex flex-col bg-card border-l border-border overflow-hidden ${theme.topBorder}`}
        >
          {/* Top Action Bar */}
          <SheetHeader className="border-b border-border px-5 py-3.5 pr-12 flex flex-row items-center justify-between gap-2 space-y-0">
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${theme.pillBg}`}
                  >
                    <StatusIcon columnKey={colKey} className="size-3.5" />
                    <span>{statusLabel}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {COLUMNS.map((c) => (
                    <DropdownMenuItem
                      key={c.key}
                      disabled={c.key === colKey}
                      onClick={() => onStatusChange(task, c.status)}
                    >
                      <StatusIcon columnKey={c.key} className="size-3.5" />
                      {c.title}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DueDateBadge task={task} />
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => onEditTaskModal(task)}
                aria-label="Open full edit modal"
                title="Edit task modal"
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => onDeleteTask(task)}
                aria-label="Delete task"
                title="Delete task"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>

            <SheetTitle className="sr-only">
              {task?.title || "Task Details"}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Inspect and update task properties, assignees, and comments.
            </SheetDescription>
          </SheetHeader>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
            {/* Title & Description Section */}
            <div className="space-y-3">
              {editingHeader ? (
                <div className="space-y-2.5 rounded-xl border border-[#4A1D96]/40 bg-muted/20 p-3">
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      Task Title
                    </label>
                    <Input
                      autoFocus
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      className="text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      Description
                    </label>
                    <Textarea
                      rows={3}
                      value={descDraft}
                      onChange={(e) => setDescDraft(e.target.value)}
                      placeholder="Add clear acceptance criteria or notes..."
                      className="text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setTitleDraft(task?.title || task?.name || "");
                        setDescDraft(task?.description || "");
                        setEditingHeader(false);
                      }}
                      disabled={savingFields}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      onClick={handleSaveTitleDesc}
                      disabled={!titleDraft.trim() || savingFields}
                      className="bg-[#4A1D96] hover:bg-[#3d177d] text-white"
                    >
                      <Check className="size-3" />
                      {savingFields ? "Saving..." : "Save changes"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => setEditingHeader(true)}
                  className="group rounded-xl border border-transparent hover:border-border hover:bg-muted/30 p-2 -mx-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-foreground leading-snug">
                      {task?.title || task?.name || "Untitled Task"}
                    </h2>
                    <span className="opacity-0 group-hover:opacity-100 text-[11px] text-muted-foreground flex items-center gap-1 shrink-0">
                      <Pencil className="size-3" /> Edit
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {task?.description ||
                      "No description provided. Click to add details."}
                  </p>
                </div>
              )}
            </div>

            {/* Metadata Grid: Due Date & Assignees */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-purple-200/60 dark:border-purple-900/40 bg-purple-50/30 dark:bg-purple-950/15 p-3.5">
              <div>
                <label
                  htmlFor="inspector-due-date"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
                >
                  <Calendar className="size-3.5 text-[#4A1D96]" /> Due Date
                </label>
                <Input
                  id="inspector-due-date"
                  type="date"
                  value={dateInputVal}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="h-8 text-xs bg-background"
                />
              </div>

              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  <Users className="size-3.5 text-[#4A1D96]" /> Assignees (
                  {assignees.length})
                </span>
                {assignees.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-1">
                    No team members assigned
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {assignees.map((person: any, i: number) => {
                      const resolved = resolvePerson(person, employees);
                      const avatarColor = getAvatarColorClass(
                        resolved.name || resolved.id
                      );
                      return (
                        <span
                          key={`${resolved.id}-${i}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground"
                        >
                          <Avatar size="sm" className="size-4">
                            <AvatarFallback
                              className={`${avatarColor} text-[9px] font-bold`}
                            >
                              {resolved.initials}
                            </AvatarFallback>
                          </Avatar>
                          <span className="truncate max-w-[110px]">
                            {resolved.name}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Activity & Comments Thread */}
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="size-4 text-[#4A1D96]" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                    Activity & Comments
                  </h3>
                </div>
                <span className="rounded-full bg-purple-100 text-[#4A1D96] dark:bg-purple-950/60 dark:text-purple-300 px-2 py-0.5 text-[11px] font-semibold">
                  {comments.length}
                </span>
              </div>

              {comments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-8 px-4 text-center">
                  <MessageSquare className="size-5 text-muted-foreground/50 mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-foreground">
                    No comments yet
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Start the conversation or type @ to mention a teammate.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {comments.map((c: any, i: number) => {
                    const commentId = c?._id || c?.id || String(i);
                    const authorName =
                      c?.commentedBy?.name ||
                      c?.user?.name ||
                      c?.author?.name ||
                      c?.author ||
                      "Team member";
                    const authorId =
                      c?.commentedBy?._id ||
                      c?.commentedBy?.id ||
                      c?.user?._id ||
                      c?.userId ||
                      "";
                    const canDelete =
                      isAdmin ||
                      (currentUserId &&
                        authorId &&
                        String(authorId) === String(currentUserId));
                    const body = c?.comment || c?.text || c?.message || "";
                    const createdAt = c?.createdAt || c?.date;
                    const avatarColor = getAvatarColorClass(authorName);

                    return (
                      <div
                        key={commentId}
                        className="group rounded-xl border border-border bg-background p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar size="sm" className="size-5">
                              <AvatarFallback
                                className={`${avatarColor} text-[9px] font-bold`}
                              >
                                {getInitials(authorName)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-xs font-semibold text-foreground truncate">
                              {authorName}
                            </span>
                            {createdAt && (
                              <span className="text-[10px] text-muted-foreground shrink-0">
                                · {formatFullDate(createdAt)}
                              </span>
                            )}
                          </div>

                          {canDelete && (c?._id || c?.id) && (
                            <button
                              type="button"
                              onClick={() =>
                                setCommentToDelete(String(c?._id || c?.id))
                              }
                              aria-label="Delete comment"
                              className="opacity-0 group-hover:opacity-100 rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          )}
                        </div>

                        <p className="text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed pl-7">
                          {body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Bottom Comment Composer */}
          <form
            onSubmit={handleCommentSubmit}
            className="border-t border-border bg-muted/20 p-3.5 space-y-2 relative"
          >
            {/* @Mention Autocomplete Popover */}
            {mentionQuery !== null && filteredMentions.length > 0 && (
              <div className="absolute bottom-full left-3.5 right-3.5 mb-1.5 rounded-xl border border-border bg-popover p-1.5 shadow-lg z-50 max-h-44 overflow-y-auto">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Mention teammate
                </p>
                {filteredMentions.map((emp: any) => {
                  const empId = emp?._id || emp?.id;
                  const empName = emp?.name || emp?.email || "Employee";
                  const avatarColor = getAvatarColorClass(empName);
                  return (
                    <button
                      key={empId}
                      type="button"
                      onClick={() => insertMention(emp)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted transition-colors"
                    >
                      <Avatar size="sm" className="size-5">
                        <AvatarFallback
                          className={`${avatarColor} text-[9px] font-bold`}
                        >
                          {getInitials(empName)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium text-foreground truncate">
                        {empName}
                      </span>
                      {emp?.email && (
                        <span className="text-[10px] text-muted-foreground truncate ml-auto">
                          {emp.email}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <Textarea
              rows={2}
              value={commentText}
              onChange={(e) => handleCommentChange(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleCommentSubmit();
                }
              }}
              placeholder="Write a comment... Type @ to mention teammates (Ctrl+Enter to send)"
              className="text-xs bg-background resize-none"
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setCommentText((prev) =>
                    prev.endsWith(" ") || prev.length === 0
                      ? `${prev}@`
                      : `${prev} @`
                  );
                  setMentionQuery("");
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <AtSign className="size-3" /> Mention
              </button>

              <Button
                type="submit"
                size="xs"
                disabled={!commentText.trim() || submittingComment}
                className="bg-[#4A1D96] hover:bg-[#3d177d] text-white"
              >
                <Send className="size-3" />
                {submittingComment ? "Sending..." : "Comment"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Comment Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(commentToDelete)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setCommentToDelete(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete comment?</AlertDialogTitle>
            <AlertDialogDescription>
              This comment will be permanently removed from the task activity
              log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (commentToDelete) {
                  await onDeleteComment(task, commentToDelete);
                  setCommentToDelete(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
