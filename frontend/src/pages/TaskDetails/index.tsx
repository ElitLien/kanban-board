import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ETaskStatus, IProject, ITask, ITaskComment } from "../../api/types";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import { toast } from "../../components/Toast/toastStore";
import Avatar from "../../components/Avatar";
import EditTaskModal from "../../components/EditTaskModal";
import DeleteModal from "../../components/DeleteModal";
import "./style.scss";
import { useProjectRole } from "../../hooks/useProjectRole";
import { useProjectRealtime } from "../../hooks/useProjectRealtime";

const STATUS_LABEL: Record<ETaskStatus, string> = {
  todo: "Todo",
  in_progress: "In Progress",
  done: "Done",
};

const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatCommentTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (sameDay(d, now)) return `today ${time}`;
  if (sameDay(d, yesterday)) return `yesterday ${time}`;
  return `${d.toLocaleDateString("en-US", { day: "numeric", month: "short" })} at ${time}`;
}

function TaskDetails() {
  const { projectId, taskId } = useParams();
  useProjectRealtime(projectId);
  const { canWrite, userId } = useProjectRole(projectId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editBody, setEditBody] = useState("");
  const [editTaskOpen, setEditTaskOpen] = useState(false);
  const [deleteTaskOpen, setDeleteTaskOpen] = useState(false);

  const taskData = useQuery({
    queryKey: ["tasks", taskId],
    queryFn: () => api.get<ITask>(`/tasks/${taskId}`),
    enabled: taskId !== undefined,
  });

  const projectData = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api.get<IProject>(`/projects/${projectId}`),
    enabled: projectId !== undefined,
  });

  const commentsList = useQuery({
    queryKey: ["tasks", taskId, "comments"],
    queryFn: () => api.get<ITaskComment[]>(`/tasks/${taskId}/comments`),
    enabled: taskId !== undefined,
  });

  const createComment = useMutation({
    mutationFn: (payload: { body: string }) =>
      api.post<ITaskComment>(`/tasks/${taskId}/comments`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", taskId, "comments"] });
      setBody("");
      toast.success("Comment added");
    },
    onError: (error) => {
      toast.error(
        "Could not add comment",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },
  });

  const moveTask = useMutation({
    mutationFn: (vars: { status: ETaskStatus; position: number }) =>
      api.patch<ITask>(`/tasks/${taskId}/move`, vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId, "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (error) => {
      toast.error(
        "Could not move task",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },
  });

  const editComment = useMutation({
    mutationFn: (vars: { commentId: number; body: string }) =>
      api.patch<ITaskComment>(`/tasks/${taskId}/comments/${vars.commentId}`, { body: vars.body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", taskId, "comments"] });
      setEditingId(null);
      setEditBody("");
      toast.success("Comment updated");
    },
    onError: (error) => {
      toast.error(
        "Could not update comment",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },
  });

  const removeComment = useMutation({
    mutationFn: (commentId: number) => api.delete(`/tasks/${taskId}/comments/${commentId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", taskId, "comments"] });
      toast.success("Comment deleted");
    },
    onError: (error) => {
      toast.error(
        "Could not delete comment",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },
  });

  const deleteTask = useMutation({
    mutationFn: (vars: { id: number }) => api.delete<unknown>(`/tasks/${vars.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId, "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Task deleted");
      navigate(`/projects/${projectId}`);
    },
    onError: (error) => {
      toast.error(
        "Could not delete task",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },
  });

  const task = taskData.data;
  const comments = commentsList.data ?? [];

  if (taskData.isPending) {
    return <p className="task-details__status">Loading task...</p>;
  }

  if (taskData.isError || !task) {
    return (
      <p className="task-details__status" role="alert">
        Failed to load task
      </p>
    );
  }

  function onSubmitComment(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    createComment.mutate({ body: body.trim() });
  }

  function startEdit(comment: ITaskComment) {
    setEditingId(comment.id);
    setEditBody(comment.body);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditBody("");
  }

  function onSubmitEdit(event: FormEvent, commentId: number) {
    event.preventDefault();
    if (!editBody.trim()) return;
    editComment.mutate({ commentId, body: editBody.trim() });
  }

  function handleDeleteComment(commentId: number) {
    if (!window.confirm("Delete comment?")) return;
    removeComment.mutate(commentId);
  }

  return (
    <div className="task-details">
      <div className="task-details__head">
        <h1 className="task-details__title">{task.title}</h1>
        {canWrite && (
          <div className="task-details__actions">
            <button type="button" className="btn-edit" onClick={() => setEditTaskOpen(true)}>
              ✎ Edit
            </button>
            <button type="button" className="btn-del" onClick={() => setDeleteTaskOpen(true)}>
              🗑 Delete
            </button>
          </div>
        )}
      </div>

      <div className="task-details__layout">
        <div className="task-details__main">

          <section className="td-card">
            <h2 className="td-card__label">Description</h2>
            <p className="td-desc">{task.description || "No description yet."}</p>
          </section>

          <section className="td-card">
            <h2 className="td-card__label">Comments · {comments.length}</h2>

            {commentsList.isError && (
              <p className="td-desc" role="alert">
                Failed to load comments
              </p>
            )}

            <div className="comments">
              {comments.map((c) => {
                const isMine = String(c.authorId) === String(userId);
                const editing = editingId === c.id;
                return (
                  <div className="comment" key={c.id}>
                    <Avatar name={c.author?.name ?? "?"} size={24} />
                    <div className="comment__body">
                      <div className="comment__row">
                        <span className="comment__name">{c.author?.name ?? "Unknown"}</span>
                        <span className="comment__time">{formatCommentTime(c.createdAt)}</span>

                        {isMine && (
                          <span className="comment__actions">
                            <button
                              type="button"
                              className="comment__action"
                              aria-label="Edit comment"
                              onClick={() => startEdit(c)}
                            >
                              ✎
                            </button>
                            <button
                              type="button"
                              className="comment__action"
                              aria-label="Delete comment"
                              onClick={() => handleDeleteComment(c.id)}
                              disabled={removeComment.isPending}
                            >
                              ✕
                            </button>
                          </span>
                        )}
                      </div>

                      {editing ? (
                        <form className="comment-edit" onSubmit={(e) => onSubmitEdit(e, c.id)}>
                          <input
                            className="field-control"
                            value={editBody}
                            onChange={(e) => setEditBody(e.target.value)}
                            maxLength={5000}
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="btn-submit"
                            disabled={editComment.isPending || !editBody.trim()}
                          >
                            Save
                          </button>
                          <button type="button" className="btn-cancel" onClick={cancelEdit}>
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="comment__text">{c.body}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <form className="comment-input" onSubmit={onSubmitComment}>
              <input
                className="field-control"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a comment…"
                maxLength={5000}
              />
              <button
                type="submit"
                className="btn-submit"
                disabled={createComment.isPending || !body.trim()}
              >
                {createComment.isPending ? "Adding…" : "Add comment"}
              </button>
            </form>
          </section>
        </div>

        <aside className="task-details__side">
          <section className="td-meta">
            <div className="td-meta__row">
              <span className="td-meta__key">Status</span>
              <span className="td-meta__value">
                <span className={`td-badge td-badge--status-${task.status}`}>
                  {STATUS_LABEL[task.status]}
                </span>
              </span>
            </div>
            <div className="td-meta__row">
              <span className="td-meta__key">Priority</span>
              <span className="td-meta__value">
                <span className={`td-badge td-badge--priority-${task.priority}`}>
                  {PRIORITY_LABEL[task.priority] ?? task.priority}
                </span>
              </span>
            </div>
            <div className="td-meta__row">
              <span className="td-meta__key">Assignee</span>
              <span className="td-meta__value">
                {task.assignee ? (
                  <>
                    <Avatar name={task.assignee.name} size={22} />
                    {task.assignee.name}
                  </>
                ) : (
                  "—"
                )}
              </span>
            </div>
            <div className="td-meta__row">
              <span className="td-meta__key">Due date</span>
              <span className="td-meta__value">{task.dueDate ? formatDate(task.dueDate) : "—"}</span>
            </div>
            <div className="td-meta__row">
              <span className="td-meta__key">Project</span>
              <span className="td-meta__value">{projectData.data?.name ?? "—"}</span>
            </div>
          </section>

          {task.status !== "done" ? (
            <button
              className="td-move"
              onClick={() => moveTask.mutate({ status: "done", position: task.position })}
              disabled={moveTask.isPending}
            >
              Move to "Done"
            </button>
          ) : (
            <button
              className="td-move"
              onClick={() => moveTask.mutate({ status: "in_progress", position: task.position })}
              disabled={moveTask.isPending}
            >
              Return to "In Progress"
            </button>
          )}
        </aside>
      </div>

      <EditTaskModal open={editTaskOpen} onClose={() => setEditTaskOpen(false)} task={task} />

      <DeleteModal
        open={deleteTaskOpen}
        onClose={() => setDeleteTaskOpen(false)}
        itemType="task"
        itemName={task.title}
        itemId={task.id}
        result={deleteTask}
      />
    </div>
  );
}

export default TaskDetails;
