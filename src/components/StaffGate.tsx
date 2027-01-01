import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../services/api";
import { logout } from "../services/AuthService";
import OperationsLayout from "./OperationsLayout";

type StaffSession = { role: "RECEPTIONIST" | "MANAGER"; hotelIds: number[] };

export default function StaffGate() {
  const [session, setSession] = useState<StaffSession>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<StaffSession>("/api/staff/me", { auth: true, signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return;
        if (!["MANAGER", "RECEPTIONIST"].includes(data.role) || !data.hotelIds?.length) {
          setError("This account has no staff assignment.");
          return;
        }
        setSession(data);
      })
      .catch(reason => {
        if (!controller.signal.aborted) {
          setError(reason.status === 403 ? "This account has no staff assignment." : "Could not verify staff access.");
        }
      });
    return () => controller.abort();
  }, []);

  if (error) return (
    <main className="ops-page">
      <p className="ops-error" role="alert">{error}</p>
      <Link to="/">Public booking website</Link>{" · "}
      <Link to="/staff/login" onClick={logout}>Sign in to another account</Link>
    </main>
  );
  if (!session) return <p role="status">Checking staff access…</p>;
  return <OperationsLayout manager={session.role === "MANAGER"} hotelIds={session.hotelIds} />;
}
