import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import type { ETaskPriority, ETaskStatus, IProjectMember, ITask } from "../../api/types";
import { toast } from "../Toast/toastStore";
import Modal from "../Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  task: ITask;
}

interface EditTaskBody {
  title: string;
  description?: string | null;
  status: ETaskStatus;
  priority: ETaskPriority;
  dueDate?: string | null;
  assigneeId?: number | null;
}

const STATUS_OPTIONS: { value: ETaskStatus; label: string }[] = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

const PRIORITY_OPTIONS: { value: ETaskPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

function EditTaskModal({ open, onClose, task }: Props) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [status, setStatus] = useState<ETaskStatus>(task.status);
  const [priority, setPriority] = useState<ETaskPriority>(task.priority);
  const [dueDate, setDueDate] = useState(toDateInput(task.dueDate));
  const [assigneeId, setAssigneeId] = useState<number | null>(task.assigneeId);

  const members = useQuery({
    queryKey: ["project", String(task.projectId), "members"],
    queryFn: () => api.get<IProjectMember[]>(`/projects/${task.projectId}/members`),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setTitle(task.title);
    setDescription(task.description ?? "");
    setStatus(task.status);
    setPriority(task.priority);
    setDueDate(toDateInput(task.dueDate));
    setAssigneeId(task.assigneeId);
  }, [open, task]);

  const edit = useMutation({
    mutationFn: (body: EditTaskBody) => api.patch<ITask>(`/tasks/${task.id}`, body),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", String(task.id)] });
      queryClient.invalidateQueries({ queryKey: ["project", String(task.projectId), "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["project", String(task.projectId)] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Task updated");
      onClose();
    },

    onError: (error) => {
      toast.error(
        "Could not update task",
        error instanceof ApiError ? error.message : "Check your connection and try again.",
      );
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    edit.mutate({
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      dueDate: dueDate || null,
      assigneeId,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit task"
      wide
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={onClose} disabled={edit.isPending}>
            Cancel
          </button>
          <button
            type="submit"
            form="edit-task-form"
            className="btn-submit"
            disabled={edit.isPending || !title.trim()}
          >
            {edit.isPending ? "Saving…" : "Save changes"}
          </button>
        </>
      }
    >
      <form id="edit-task-form" className="modal-form" onSubmit={onSubmit}>
        <div className="field-group">
          <label className="field-label" htmlFor="edit-task-title">
            Task title
          </label>
          <input
            id="edit-task-title"
            className="field-control"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            required
            autoFocus
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="edit-task-desc">
            Description
          </label>
          <textarea
            id="edit-task-desc"
            className="field-control field-control--area"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={5000}
          />
        </div>

        <div className="field-row">
          <div className="field-group">
            <label className="field-label" htmlFor="edit-task-status">
              Status
            </label>
            <select
              id="edit-task-status"
              className="field-control"
              value={status}
              onChange={(e) => setStatus(e.target.value as ETaskStatus)}
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="edit-task-priority">
              Priority
            </label>
            <select
              id="edit-task-priority"
              className="field-control"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ETaskPriority)}
            >
              {PRIORITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-row">
          <div className="field-group">
            <label className="field-label" htmlFor="edit-task-assignee">
              Assignee
            </label>
            <select
              id="edit-task-assignee"
              className="field-control"
              value={assigneeId === null ? "" : String(assigneeId)}
              onChange={(e) => setAssigneeId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">— No assignee —</option>

              {assigneeId !== null &&
                task.assignee &&
                !(members.data ?? []).some((m) => m.userId === assigneeId) && (
                  <option value={assigneeId}>{task.assignee.name}</option>
                )}
              {(members.data ?? []).map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.user.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="edit-task-due">
              Due date
            </label>
            <input
              id="edit-task-due"
              type="date"
              className="field-control"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default EditTaskModal;
