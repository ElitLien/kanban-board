import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { IProjectMember, Profile } from "../api/types";

export function useProjectRole(projectId: string | number | undefined) {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.get<Profile>("/auth/me") });
  const members = useQuery({
    queryKey: ["project", String(projectId), "members"],
    queryFn: () => api.get<IProjectMember[]>(`/projects/${projectId}/members`),
    enabled: projectId !== undefined,
  });

	const role = (members.data ?? []).find((m) => String(m.userId) === String(me.data?.id))?.role ?? null;

  return {
    role,
    members,
    userId: me.data?.id ?? null,
    isOwner: role === "owner",
    canWrite: role === "owner" || role === "editor",
    isLoading: me.isPending || members.isPending,
  };
}
