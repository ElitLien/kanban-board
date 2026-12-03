import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import type { IListResponse, IProject } from "../../api/types";
import ProjectCard from "../../components/ProjectCard";
import CreateProjectModal from "../../components/CreateProjectModal";
import './style.scss';

function ProjectBoard() {
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const projectsList = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.get<IListResponse<IProject>>("/projects"),
  });

  return (
    <div className="board">
      <div className="board-header">
        <div className="board-header-left">
          <div className="board-header-left-title">Projects</div>
          <div className="board-header-left-text">Choose project for enter tasks board</div>
        </div>
        <button onClick={() => setProjectModalOpen(true)}>+ New Project</button>
      </div>
      <main>
        {projectsList.isPending && <span>Loading projects...</span>}
        {projectsList.isError && <span role="alert">Failed to load projects</span>}
        {projectsList.data?.data && projectsList.data.data.map((el) => <ProjectCard key={el.id} projectData={el} />)}
      </main>

      <CreateProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
      />
    </div>
  );
}

export default ProjectBoard;
