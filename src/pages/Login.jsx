import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { login } from "../services/AuthService";

function Login({ staff = false }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const guestView = !staff;
  const navigate = useNavigate();

  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login({ email, password });
      navigate(guestView ? "/" : "/staff", { replace: true });
    } catch {
      setError("Invalid email or password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={guestView ? "auth-page" : "auth-page staff-auth-page"}>
      <div className="auth-panel">
        <div className="auth-panel-content">
          <div className="auth-panel-logo" aria-hidden="true">HMS</div>
          <h2>{guestView ? "Manage your stay" : "Hotel Management System"}</h2>
          <p>{guestView
            ? "Sign in to book a stay and review your reservations."
            : "Your workspace for managing hotel rooms, availability and reservations."}</p>
          <ul className="auth-panel-perks">
            {guestView ? (
              <>
                <li>Search hotels and available rooms</li>
                <li>View your guest reservations</li>
              </>
            ) : (
              <>
                <li>Hotel operations dashboard</li>
                <li>Manage room inventory</li>
                <li>Create and cancel reservations</li>
              </>
            )}
          </ul>
        </div>
      </div>
      <div className="auth-form-panel">
        <div className="auth-form-inner">
          <h1 className="auth-form-title">{guestView ? "Guest sign in" : "Staff sign in"}</h1>
          <p className="auth-form-subtitle">
            {guestView ? (
              <>Don't have an account? <Link to="/register" className="auth-link">Create one</Link></>
            ) : "Sign in with the account assigned to your hotel."}
          </p>
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" autoComplete="email" value={email}
                placeholder="you@example.com" onChange={event => setEmail(event.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="input-wrapper">
                <input id="password" type={showPassword ? "text" : "password"}
                  autoComplete="current-password" value={password}
                  placeholder="Enter your password" onChange={event => setPassword(event.target.value)} required />
                <button type="button" className="btn-link input-affix" onClick={() => setShowPassword(value => !value)}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </button>
            <div className="auth-form-footer">
              <Link to="/forgot-password" className="auth-link forgot-link">Forgot password?</Link>
            </div>
          </form>
          {!guestView && <p className="auth-form-subtitle">
            Booking as a guest? <Link to="/login?view=guest" className="auth-link">Guest sign in</Link>
          </p>}
        </div>
      </div>
    </div>
  );
}

export default Login;
