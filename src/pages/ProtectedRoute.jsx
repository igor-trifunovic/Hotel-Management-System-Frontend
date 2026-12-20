import { Navigate } from "react-router-dom";
import { isLoggedIn } from "../services/AuthService";

function ProtectedRoute({ children, loginPath = "/staff/login" }) {
  if (!isLoggedIn()) {
    return <Navigate to={loginPath} replace />;
  }
  return children;
}

export default ProtectedRoute;
