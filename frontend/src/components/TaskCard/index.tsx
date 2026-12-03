import type { ITask } from "../../api/types";
import { useNavigate } from "react-router-dom";
import Avatar from "../Avatar";
import "./style.scss";

const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

function formatDue(iso: string): string {
  const date = new Date(iso);
  const isToday = date.toDateString() === new Date().toDateString();
  if (isToday) return "today";
  return date.toLocaleDateString("uk-UA", { day: "numeric", month: "short" });
}

function TaskCard({ taskData, projectId }: { taskData: ITask; projectId: number }) {
  const navigate = useNavigate();

  if (!taskData) return null;

  const { id, title, priority, dueDate, assignee } = taskData;

  return (
    <article className="task-card" onClick={() => navigate(`/projects/${projectId}/tasks/${id}`)}>
      <span className={`task-card__label task-card__label--${priority}`}>
        {PRIORITY_LABEL[priority] ?? priority}
      </span>

      <h3 className="task-card__title">{title}</h3>

      <div className="task-card__footer">
        {assignee && <Avatar name={assignee.name} size={22} />}
        {dueDate && <span className="task-card__due">{formatDue(dueDate)}</span>}
      </div>
    </article>
  );
}

export default TaskCard;
