import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { restoreSession } from "./api/session";
import { useAuthStatus } from "./api/tokenStore";
import ProjectBoard from "./pages/ProjectBoard";
import Login from "./pages/Login";
import "./App.css";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import ProjectDetails from "./pages/ProjectDetails";
import TaskDetails from "./pages/TaskDetails";
import AppLayout from "./components/AppLayout";

function App() {
  const status = useAuthStatus();
  const queryClient = useQueryClient();

  useEffect(() => {
    void restoreSession();
  }, []);

  useEffect(() => {
    if (status === "anonymous") queryClient.clear();
  }, [status, queryClient]);

  if (status === "unknown") {
    return <div className="app-loading">Loading…</div>;
  }

  return status === "authenticated" ? (
    <Router>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<ProjectBoard />} />
          <Route path="/projects/:projectId" element={<ProjectDetails />} />
          <Route path="/projects/:projectId/tasks/:taskId" element={<TaskDetails />} />
        </Route>
      </Routes>
    </Router>
  ) : (
    <Login />
  );
}

export default App;
