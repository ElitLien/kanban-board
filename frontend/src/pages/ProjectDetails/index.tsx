import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import type { ETaskStatus, IListResponse, IProject, ITask } from "../../api/types";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import TaskCard from "../../components/TaskCard";
import { toast } from "../../components/Toast/toastStore";
import "./style.scss";
import { useRef, useState, type DragEvent } from "react";
import CreateTaskModal from "../../components/CreateTaskModal";
import Avatar from "../../components/Avatar";
import ProjectMembers from "../../components/ProjectMembers";
import EditProjectModal from "../../components/EditProjectModal";
import DeleteModal from "../../components/DeleteModal";
import { useProjectRole } from "../../hooks/useProjectRole";
import { useProjectRealtime } from "../../hooks/useProjectRealtime";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const COLUMNS: { status: ETaskStatus; title: string; color: string }[] = [
  { status: "todo", title: "Todo", color: "#aa3bff" },
  { status: "in_progress", title: "In Progress", color: "#38bdf8" },
  { status: "done", title: "Done", color: "#34d399" },
];

function ProjectDetails() {
  const { projectId } = useParams();
  useProjectRealtime(projectId);
  const { members, userId, canWrite, isOwner } = useProjectRole(projectId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [taskModalOpen, setTaskModalOpen] = useState<boolean>(false);
  const [editProjectModalOpen, setEditProjectModalOpen] = useState<boolean>(false);
  const [deleteProjectModalOpen, setDeleteProjectModalOpen] = useState<boolean>(false);
  const [newTaskStatus, setNewTaskStatus] = useState<ETaskStatus>("todo");

  const [dragOverStatus, setDragOverStatus] = useState<ETaskStatus | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const draggedTaskRef = useRef<ITask | null>(null);

  const projectData = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api.get<IProject>(`/projects/${projectId}`),
    enabled: projectId !== undefined,
  });

  const tasksList = useQuery({
    queryKey: ["project", projectId, "tasks"],
    queryFn: () => api.get<IListResponse<ITask>>(`/projects/${projectId}/tasks`),
    enabled: projectId !== undefined,
  });

  const moveTask = useMutation({
    mutationFn: (vars: { taskId: number; status: ETaskStatus; position: number }) =>
      api.patch<ITask>(`/tasks/${vars.taskId}/move`, {
        status: vars.status,
        position: vars.position,
      }),

    onMutate: async (vars) => {
      const key = ["project", projectId, "tasks"];
      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<IListResponse<ITask>>(key);
      if (previous) {
        queryClient.setQueryData<IListResponse<ITask>>(key, {
          ...previous,
          data: previous.data.map((t) =>
            t.id === vars.taskId ? { ...t, status: vars.status, position: vars.position } : t,
          ),
        });
      }
      return { previous };
    },

    onError: (error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["project", projectId, "tasks"], context.previous);
      }
      toast.error(
        "Could not move task",
        error instanceof ApiError ? error.message : "Check your connection and try again.",
      );
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId, "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  const deleteProject = useMutation({
    mutationFn: (vars: { id: number }) => api.delete<unknown>(`/projects/${vars.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Project deleted");
      navigate("/");
    },
    onError: (error) => {
      toast.error(
        "Could not delete project",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },
  });

  function openCreateTask(status: ETaskStatus = "todo") {
    setNewTaskStatus(status);
    setTaskModalOpen(true);
  }

  const project = projectData.data;
  const tasks = tasksList.data?.data ?? [];

  function handleDragStart(event: DragEvent<HTMLElement>, task: ITask) {
    draggedTaskRef.current = task;
    setDraggingId(task.id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(task.id));
  }

  function handleDragEnd() {
    draggedTaskRef.current = null;
    setDraggingId(null);
    setDragOverStatus(null);
  }

  function handleDragOver(event: DragEvent<HTMLElement>, status: ETaskStatus) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverStatus !== status) setDragOverStatus(status);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragOverStatus(null);
    }
  }

  function handleDrop(event: DragEvent<HTMLElement>, targetStatus: ETaskStatus) {
    event.preventDefault();
    setDragOverStatus(null);

    const task = draggedTaskRef.current;
    draggedTaskRef.current = null;
    setDraggingId(null);

    if (!task || task.status === targetStatus) return;

    const targetTasks = tasks.filter((t) => t.status === targetStatus);
    const maxPosition = targetTasks.reduce((max, t) => Math.max(max, t.position), 0);

    moveTask.mutate({ taskId: task.id, status: targetStatus, position: maxPosition + 1000 });
  }

  if (!project) return null;

  return (
    <div className="project-details">
      <div className="project-details-header">
        <div className="project-details-header-title">{project.name}</div>
        <div className="project-details-header-buttons">
          { canWrite && <button onClick={() => setEditProjectModalOpen((el) => !el)}>⚙ Edit Project</button>}
          { canWrite && <button onClick={() => openCreateTask()}>+ Add Task</button>}
          { isOwner && <button onClick={() => setDeleteProjectModalOpen((el) => !el)}>Delete Project</button> }
        </div>
      </div>

      <div className="project-details-description">
        <article className="project-details-description-card">
          {project.description && <div className="project-details-description-text">{project.description}</div>}
          <div className="project-details-description-details">
            <div className="project-details-description-details-block">
              <div className="project-details-description-details-block-title">OWNER</div>
              <div className="project-details-description-details-block-text">
                {project.owner ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                    <Avatar name={project.owner.name} size={22} />
                    {project.owner.name}
                  </span>
                ) : (
                  `#${project.ownerId}`
                )}
              </div>
            </div>
            <div className="project-details-description-details-block">
              <div className="project-details-description-details-block-title">CREATED</div>
              <div className="project-details-description-details-block-text">{formatDate(project.createdAt)}</div>
            </div>
            <div className="project-details-description-details-block">
              <div className="project-details-description-details-block-title">UPDATED</div>
              <div className="project-details-description-details-block-text">{formatDate(project.updatedAt)}</div>
            </div>
            <div className="project-details-description-details-block">
              <div className="project-details-description-details-block-title">PROGRESS</div>
              <div className="project-details-description-details-block-text">
                {project.doneCount} / {project.taskCount} tasks
              </div>
            </div>
          </div>
        </article>
      </div>

      <ProjectMembers
        projectId={project.id}
        members={members}
        userId={userId}
      />

      {tasksList.isPending && <p className="task-board__status">Loading tasks...</p>}
      {tasksList.isError && (
        <p className="task-board__status" role="alert">
          Failed to load task
        </p>
      )}

      {tasksList.data && (
        <main className="task-board">
          {COLUMNS.map((col) => {
            const columnTasks = tasks.filter((t) => t.status === col.status);
            return (
              <section
                key={col.status}
                className={`task-column${dragOverStatus === col.status ? " task-column--over" : ""}`}
                onDragOver={(e) => handleDragOver(e, col.status)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, col.status)}
              >
                <div className="task-column__head">
                  <span className="task-column__dot" style={{ background: col.color }} />
                  <span className="task-column__name">{col.title}</span>
                  <span className="task-column__count">{columnTasks.length}</span>
                </div>

                {columnTasks.map((el) => (
                  <div
                    key={el.id}
                    className="task-draggable"
                    draggable
                    data-dragging={draggingId === el.id}
                    onDragStart={(e) => handleDragStart(e, el)}
                    onDragEnd={handleDragEnd}
                  >
                    <TaskCard taskData={el} projectId={project.id} />
                  </div>
                ))}

                {canWrite && <button
                  type="button"
                  className="task-column__add"
                  onClick={() => openCreateTask(col.status)}
                >
                  + Add Task
                </button>}
              </section>
            );
          })}
        </main>
      )}

      <CreateTaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        projectId={project.id}
        initialStatus={newTaskStatus}
      />

      <EditProjectModal
        open={editProjectModalOpen}
        onClose={() => setEditProjectModalOpen(false)}
        projectId={project.id}
        name={project.name}
        description={project.description}
        onDelete={() => {
          setEditProjectModalOpen(false);
          setDeleteProjectModalOpen(true);
        }}
      />

      <DeleteModal
        open={deleteProjectModalOpen}
        onClose={() => setDeleteProjectModalOpen(false)}
        itemType="project"
        itemName={project.name}
        itemId={project.id}
        result={deleteProject}
      />
    </div>
  );
}

export default ProjectDetails;
