import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Profile } from "../../api/types";
import { clearSession, refreshStore } from "../../api/tokenStore";
import { toast } from "../Toast/toastStore";

function Header() {
	const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<Profile>("/auth/me"),
  });

	const logout = useMutation({
    mutationFn: () => api.post<void>("/auth/logout", { refreshToken: refreshStore.get() }),
    onSettled: () => clearSession(),
    onSuccess: () => {
      toast.success("Exit from account", "Your exit are success.");
    }
  });

  return (
		<header>
			{me.isPending && <span>Loading profile…</span>}
			{me.isError && <span role="alert">Failed to load profile</span>}
			{me.data && (
				<span>
					{me.data.name} · projects: {me.data._count.projects} · tasks:{" "}
					{me.data._count.assignedTasks}
				</span>
			)}

			<button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>
				Sign out
			</button>
		</header>)
}

export default Header;
