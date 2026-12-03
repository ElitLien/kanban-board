import { Outlet } from "react-router-dom";
import Breadcrumbs from "../Breadcrumbs";
import Header from "../Header";

function AppLayout() {
  return (
    <>
      <Header />
      <Breadcrumbs />
      <Outlet />
    </>
  );
}

export default AppLayout;
