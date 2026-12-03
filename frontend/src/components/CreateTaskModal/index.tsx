import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import type { ETaskPriority, ETaskStatus, ITask, Profile } from "../../api/types";
import { toast } from "../Toast/toastStore";
import Modal from "../Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: number;

  initialStatus?: ETaskStatus;
}

interface CreateTaskBody {
  title: string;
  description?: string | null;
  status: ETaskStatus;
  priority: ETaskPriority;
  dueDate?: string;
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

function CreateTaskModal({ open, onClose, projectId, initialStatus }: Props) {
  const queryClient = useQueryClient();

  const me = useQuery({ queryKey: ["me"], queryFn: () => api.get<Profile>("/auth/me") });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ETaskStatus>(initialStatus ?? "todo");
  const [priority, setPriority] = useState<ETaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    if (open) setStatus(initialStatus ?? "todo");
  }, [open, initialStatus]);

  const create = useMutation({
    mutationFn: (body: CreateTaskBody) => api.post<ITask>(`/projects/${projectId}/tasks`, body),

    onSuccess: (task) => {
      queryClient.invalidateQueries({ queryKey: ["project", String(projectId)] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Task created", `"${task.title}" added to the project.`);
      handleClose();
    },

    onError: (error) => {
      toast.error(
        "Could not create task",
        error instanceof ApiError ? error.message : "Check your connection and try again.",
      );
    },
  });

  function handleClose() {
    setTitle("");
    setDescription("");
    setStatus(initialStatus ?? "todo");
    setPriority("medium");
    setDueDate("");
    onClose();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate({
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      dueDate: dueDate || undefined,

      assigneeId: me.data ? Number(me.data.id) : undefined,
    });
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="New task"
      wide
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={handleClose} disabled={create.isPending}>
            Cancel
          </button>
          <button
            type="submit"
            form="create-task-form"
            className="btn-submit"
            disabled={create.isPending || !title.trim()}
          >
            {create.isPending ? "Creating…" : "Create task"}
          </button>
        </>
      }
    >
      <form id="create-task-form" className="modal-form" onSubmit={onSubmit}>
        <div className="field-group">
          <label className="field-label" htmlFor="task-title">
            Task title
          </label>
          <input
            id="task-title"
            className="field-control"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Add dark theme"
            maxLength={200}
            required
            autoFocus
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="task-desc">
            Description
          </label>
          <textarea
            id="task-desc"
            className="field-control field-control--area"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Task details, acceptance criteria…"
            maxLength={5000}
          />
        </div>

        <div className="field-row">
          <div className="field-group">
            <label className="field-label" htmlFor="task-status">
              Status
            </label>
            <select
              id="task-status"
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
            <label className="field-label" htmlFor="task-priority">
              Priority
            </label>
            <select
              id="task-priority"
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

        <div className="field-group">
          <label className="field-label" htmlFor="task-due">
            Due date
          </label>
          <input
            id="task-due"
            type="date"
            className="field-control"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export default CreateTaskModal;
