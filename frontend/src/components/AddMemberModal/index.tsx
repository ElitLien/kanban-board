import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import type { IProjectMember, ProjectRole } from "../../api/types";
import { toast } from "../Toast/toastStore";
import Modal from "../Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: number;
}

const ROLE_OPTIONS: { value: ProjectRole; label: string }[] = [
  { value: "editor", label: "Editor" },
  { value: "viewer", label: "Viewer" },
];

function AddMemberModal({ open, onClose, projectId }: Props) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ProjectRole>("editor");

  const add = useMutation({
    mutationFn: (body: { email: string; role: ProjectRole }) =>
      api.post<IProjectMember>(`/projects/${projectId}/members`, body),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", String(projectId), "members"] });
      toast.success("Member added", `${email.trim()} is now in the project.`);
      handleClose();
    },

    onError: (error) => {
      toast.error(
        "Could not add member",
        error instanceof ApiError ? error.message : "Check your connection and try again.",
      );
    },
  });

  function handleClose() {
    setEmail("");
    setRole("editor");
    onClose();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    add.mutate({ email: email.trim(), role });
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Add member"
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={handleClose} disabled={add.isPending}>
            Cancel
          </button>
          <button
            type="submit"
            form="add-member-form"
            className="btn-submit"
            disabled={add.isPending || !email.trim()}
          >
            {add.isPending ? "Adding…" : "Add"}
          </button>
        </>
      }
    >
      <form id="add-member-form" className="modal-form" onSubmit={onSubmit}>
        <div className="field-group">
          <label className="field-label" htmlFor="member-email">
            User email
          </label>
          <input
            id="member-email"
            type="email"
            className="field-control"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoFocus
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="member-role">
            Role
          </label>
          <select
            id="member-role"
            className="field-control"
            value={role}
            onChange={(e) => setRole(e.target.value as ProjectRole)}
          >
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </form>
    </Modal>
  );
}

export default AddMemberModal;
