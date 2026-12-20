import { Link, useNavigate } from "react-router-dom";
import { isLoggedIn, logout } from "../services/AuthService";

function Navbar() {
  const navigate = useNavigate();
  const loggedIn = isLoggedIn();

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <nav className="navbar guest-navbar" aria-label="Public navigation">
      <div className="navbar-logo">
        <Link to="/">Find your stay</Link>
      </div>
      <div className="navbar-links">
        <Link to="/">Book a stay</Link>
        {loggedIn ? (
          <>
            <Link to="/reservations">My Reservations</Link>
            <button className="btn btn-primary btn-sm" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
        <Link to="/staff">Staff workspace</Link>
      </div>
    </nav>
  );
}

export default Navbar;
