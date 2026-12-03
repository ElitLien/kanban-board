import { io, type Socket } from "socket.io-client";
import { tokenStore } from "./tokenStore";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";
const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      auth: (cb) => cb({ token: tokenStore.get() ?? "" }),
    });
  }
  return socket;
}
