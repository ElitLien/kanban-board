import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import type { IProject, IProjectEditRequest } from "../../api/types";
import { toast } from "../Toast/toastStore";
import Modal from "../Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: number;
  name: string;
  description: string | null;

  onDelete?: () => void;
}

function EditProjectModal({ open, onClose, projectId, name, description, onDelete }: Props) {
  const queryClient = useQueryClient();
  const [editName, setEditName] = useState<string>(name);
  const [editDescription, setEditDescription] = useState<string | null>(description);

  const edit = useMutation({
    mutationFn: (body: IProjectEditRequest) =>
      api.patch<IProject>(`/projects/${projectId}`, body),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      toast.success("Project are edited", `${name} are successfuly edited.`);
      onClose();
    },

    onError: (error) => {
      toast.error(
        "Project are not edited",
        error instanceof ApiError ? error.message : "Check your connection and try again.",
      );
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    edit.mutate({ name: editName, description: editDescription ?? null });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit project"
      footer={
        <>
          {onDelete && (
            <button type="button" className="btn-danger-ghost" onClick={onDelete} disabled={edit.isPending}>
              Delete project
            </button>
          )}
          <button type="button" className="btn-cancel" onClick={onClose} disabled={edit.isPending}>
            Cancel
          </button>
          <button
            type="submit"
            form="edit-project-form"
            className="btn-submit"
            disabled={edit.isPending || !editName.trim()}
          >
            {edit.isPending ? "Edited…" : "Edit"}
          </button>
        </>
      }
    >
      <form id="edit-project-form" className="modal-form" onSubmit={onSubmit}>
        <div className="field-group">
          <label className="field-label" htmlFor="project-name">
            Name
          </label>
          <input
            id="project-name"
            type="text"
            className="field-control"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Project name"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="project-description">
            Description
          </label>
          <input
            id="project-description"
            type="text"
            className="field-control"
            value={editDescription ?? ""}
            onChange={(e) => setEditDescription(e.target.value)}
            placeholder="Project description"
            required
            autoFocus
          />
        </div>
      </form>
    </Modal>
  );
}

export default EditProjectModal;
