import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSocket } from "../api/socket";

type TaskEventPayload = { id: number; projectId: number };

export function useProjectRealtime(projectId: string | undefined): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!projectId) return;

    const socket = getSocket();

    const onTaskEvent = (task: TaskEventPayload) => {
      const pid = String(task.projectId);
      queryClient.invalidateQueries({ queryKey: ["project", pid, "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["project", pid] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["tasks", String(task.id)] });
    };

    const joinRoom = () => socket.emit("join-project", projectId, () => {});

    socket.on("connect", joinRoom);
    socket.on("task-created", onTaskEvent);
    socket.on("task-updated", onTaskEvent);
    socket.on("task-moved", onTaskEvent);
    socket.on("task-deleted", onTaskEvent);

    if (socket.connected) joinRoom();
    else socket.connect();

    return () => {
      socket.off("connect", joinRoom);
      socket.off("task-created", onTaskEvent);
      socket.off("task-updated", onTaskEvent);
      socket.off("task-moved", onTaskEvent);
      socket.off("task-deleted", onTaskEvent);
      socket.disconnect();
    };
  }, [projectId, queryClient]);
}
