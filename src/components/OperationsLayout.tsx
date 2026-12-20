import { useEffect } from "react";
import { Link, NavLink, Outlet, useNavigate, useSearchParams } from "react-router-dom";
import { logout } from "../services/AuthService";
import { parseHotelId, hotelPath } from "../utils/hotelScope";

const navigation = [
  { to: "/staff", label: "Dashboard" },
  { to: "/reception/reservations", label: "Reservations" },
  { to: "/reception", label: "New reservation" },
  { to: "/rooms", label: "Room inventory" },
];

export default function OperationsLayout() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const hotelId = parseHotelId(params.get("hotelId"));
  const day = new Intl.DateTimeFormat("en", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date());

  useEffect(() => {
    const signInAgain = () => navigate("/staff/login", { replace: true });
    window.addEventListener("auth:unauthorized", signInAgain);
    return () => window.removeEventListener("auth:unauthorized", signInAgain);
  }, [navigate]);

  function handleLogout() {
    logout();
    navigate("/staff/login", { replace: true });
  }

  return (
    <div className="ops-shell">
      <aside className="ops-sidebar">
        <Link className="ops-brand" to={hotelPath("/staff", hotelId)}>
          <span className="ops-brand-mark" aria-hidden="true">H</span>
          <span>Hotel Management<span className="ops-brand-subtitle">System</span></span>
        </Link>
        <nav className="ops-navigation" aria-label="Hotel operations">
          {navigation.map(({ to, label }) => (
            <NavLink key={to} to={hotelPath(to, hotelId)} end={to !== "/reception/reservations"}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ops-sidebar-footer">
          <Link to="/">Public booking website <span aria-hidden="true">↗</span></Link>
          <button type="button" onClick={handleLogout}>Sign out</button>
        </div>
      </aside>

      <div className="ops-main">
        <header className="ops-topbar">
          <div>
            <strong>Hotel operations</strong>
            <span className="ops-topbar-date">{day}</span>
          </div>
          <span className="ops-hotel-label">{hotelId ? `Hotel #${hotelId}` : "No hotel selected"}</span>
        </header>
        <div className="ops-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
