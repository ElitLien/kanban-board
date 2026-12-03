import { useQuery } from "@tanstack/react-query";
import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../../api/client";
import type { IProject, ITask } from "../../api/types";
import "./style.scss";

interface Crumb {
  label: string;
  to?: string;
}

function Breadcrumbs() {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);

  const projectId = segments[0] === "projects" ? segments[1] : undefined;
  const taskId = segments[2] === "tasks" ? segments[3] : undefined;

  const project = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api.get<IProject>(`/projects/${projectId}`),
    enabled: projectId !== undefined,
    staleTime: 5 * 60_000,
  });

  const task = useQuery({
    queryKey: ["tasks", taskId],
    queryFn: () => api.get<ITask>(`/tasks/${taskId}`),
    enabled: taskId !== undefined,
    staleTime: 5 * 60_000,
  });

  const crumbs: Crumb[] = [{ label: "Projects", to: "/" }];

  if (projectId !== undefined) {
    crumbs.push({
      label: project.data?.name ?? "Project",
      to: taskId !== undefined ? `/projects/${projectId}` : undefined,
    });
  }

  if (taskId !== undefined) {
    crumbs.push({ label: task.data?.title ?? `Task #${taskId}` });
  }

  crumbs[crumbs.length - 1].to = undefined;

  return (
    <nav className="breadcrumbs" aria-label="Breadcrumbs navigation">
      {crumbs.map((crumb, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="breadcrumbs__sep">/</span>}

          {crumb.to ? (
            <Link to={crumb.to} className="breadcrumbs__link">
              {i === 0 && (
                <span className="breadcrumbs__back" aria-hidden="true">
                  ←
                </span>
              )}
              {crumb.label}
            </Link>
          ) : (
            <span className="breadcrumbs__current" aria-current="page">
              {crumb.label}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

export default Breadcrumbs;
