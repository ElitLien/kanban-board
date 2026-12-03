import type { IProject } from "../../api/types";
import { useNavigate } from "react-router-dom";
import "./style.scss";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ProjectCard({ projectData }: { projectData: IProject }) {
  const navigate = useNavigate();

  if (!projectData) return null;

  const { id, name, updatedAt, taskCount } = projectData;

  const done = projectData.doneCount ?? 0;
  const percent = taskCount > 0 ? Math.round((done / taskCount) * 100) : 0;

  return (
    <article className="project-card" onClick={() => navigate(`/projects/${id}`)}>
      <h3 className="project-card__title">{name}</h3>

      <div className="project-card__progress-block">
        <div
          className="project-card__progress"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Completed ${percent}%`}
        >
          <i style={{ width: `${percent}%` }} />
        </div>
        <span className="project-card__meta">
          {taskCount > 0 ? `${done} of ${taskCount} tasks done` : "No tasks yet"}
        </span>
      </div>

      <div className="project-card__footer">
        <span className="project-card__updated">Updated on {formatDate(updatedAt)}</span>
        <span className="project-card__tasks">{taskCount} tasks</span>
      </div>
    </article>
  );
}

export default ProjectCard;
