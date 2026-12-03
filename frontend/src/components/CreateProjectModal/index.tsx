import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import type { IProject } from "../../api/types";
import { toast } from "../Toast/toastStore";
import Modal from "../Modal";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface CreateProjectBody {
  name: string;
  description?: string | null;
}

function CreateProjectModal({ open, onClose }: Props) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const create = useMutation({
    mutationFn: (body: CreateProjectBody) => api.post<IProject>("/projects", body),

    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Project are created", `"${project.name}" added to list.`);
      handleClose();
    },

    onError: (error) => {
      toast.error(
        "Could not create project",
        error instanceof ApiError ? error.message : "Check your connection and try again.",
      );
    },
  });

  function handleClose() {
    setName("");
    setDescription("");
    onClose();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate({
      name: name.trim(),
      description: description.trim() || null,
    });
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="New project"
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={handleClose} disabled={create.isPending}>
            Cancel
          </button>
          <button
            type="submit"
            form="create-project-form"
            className="btn-submit"
            disabled={create.isPending || !name.trim()}
          >
            {create.isPending ? "Creating…" : "Create project"}
          </button>
        </>
      }
    >
      <form id="create-project-form" className="modal-form" onSubmit={onSubmit}>
        <div className="field-group">
          <label className="field-label" htmlFor="project-name">
            Project name
          </label>
          <input
            id="project-name"
            className="field-control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. App redesign"
            maxLength={100}
            required
            autoFocus
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="project-desc">
            Description
          </label>
          <textarea
            id="project-desc"
            className="field-control field-control--area"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description of the project and its goal…"
            maxLength={1000}
          />
        </div>
      </form>
    </Modal>
  );
}

export default CreateProjectModal;
