import { Link, useNavigate } from "react-router-dom";
import { isLoggedIn, logout } from "../services/AuthService";

function Navbar() {
  const navigate = useNavigate();
  const loggedIn = isLoggedIn();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <nav className="navbar">
      <div className="navbar-logo">
        <Link to="/">Hotel Management System</Link>
      </div>

      <div className="navbar-links">
        {loggedIn ? (
          <>
            <Link to="/">Home</Link>
            <Link to="/reservations">My Reservations</Link>
            <Link to="/reception">Reception</Link>
            <button className="btn btn-primary btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;