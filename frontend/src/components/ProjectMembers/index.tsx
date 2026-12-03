import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import { ApiError } from "../../api/errors";
import type { IProjectMember, ProjectRole } from "../../api/types";
import { toast } from "../Toast/toastStore";
import Avatar from "../Avatar";
import AddMemberModal from "../AddMemberModal";
import "./style.scss";

const ROLE_LABEL: Record<ProjectRole, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};

const MAX_STACK = 5;

function ProjectMembers({ projectId, members, userId }: { projectId: number; members: UseQueryResult<IProjectMember[], Error>; userId: number | null }) {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);

  const membersData = members.data ?? [];
  const myRole = membersData.find((m) => String(m.userId) === String(userId))?.role;
  const isOwner = myRole === "owner";
  const membersKey = ["project", String(projectId), "members"];

  const removeMember = useMutation({
    mutationFn: (userId: number) => api.delete(`/projects/${projectId}/members/${userId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: membersKey });
      toast.success("Member removed from the project");
    },
    onError: (error) => {
      toast.error(
        "Could not remove member",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },
  });

  const updateRole = useMutation({
    mutationFn: (vars: { userId: number; role: ProjectRole }) =>
      api.patch<IProjectMember>(`/projects/${projectId}/members/${vars.userId}`, {
        role: vars.role,
      }),

    onMutate: async (vars) => {
      const key = membersKey;
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<IProjectMember[]>(key);
      if (previous) {
        queryClient.setQueryData<IProjectMember[]>(
          key,
          previous.map((m) => (m.userId === vars.userId ? { ...m, role: vars.role } : m)),
        );
      }
      return { previous };
    },

    onError: (error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(membersKey, context.previous);
      }
      toast.error(
        "Could not change role",
        error instanceof ApiError ? error.message : "Please try again.",
      );
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: membersKey });
    },
  });

  return (
    <section className="members">
      <div className="members__head">
        {membersData.length > 0 && (
          <div className="members__stack">
            {membersData.slice(0, MAX_STACK).map((m) => (
              <span key={m.userId} className="members__stack-item" title={m.user.name}>
                <Avatar name={m.user.name} size={28} />
              </span>
            ))}
            {membersData.length > MAX_STACK && (
              <span className="members__stack-more">+{membersData.length - MAX_STACK}</span>
            )}
          </div>
        )}

        <span className="members__title">Members · {membersData.length}</span>

        {isOwner && (
          <button type="button" className="members__add" onClick={() => setAddOpen(true)}>
            + Add member
          </button>
        )}
      </div>

      {members.isError && (
        <p className="members__status" role="alert">
          Failed to load members
        </p>
      )}

      <ul className="members__list">
        {membersData.map((m) => (
          <li key={m.userId} className="member">
            <Avatar name={m.user.name} size={32} />
            <div className="member__info">
              <span className="member__name">{m.user.name}</span>
              <span className="member__email">{m.user.email}</span>
            </div>
            {isOwner && m.role !== "owner" ? (
              <select
                className="member__role-select"
                value={m.role}
                onChange={(e) => updateRole.mutate({ userId: m.userId, role: e.target.value as ProjectRole })}
                disabled={updateRole.isPending}
                aria-label={`Role: ${m.user.name}`}
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            ) : (
              <span className={`member__role member__role--${m.role}`}>{ROLE_LABEL[m.role]}</span>
            )}
            {isOwner && m.role !== "owner" && (
              <button
                type="button"
                className="member__remove"
                aria-label={`Remove ${m.user.name}`}
                onClick={() => removeMember.mutate(m.userId)}
                disabled={removeMember.isPending}
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>

      <AddMemberModal open={addOpen} onClose={() => setAddOpen(false)} projectId={projectId} />
    </section>
  );
}

export default ProjectMembers;
