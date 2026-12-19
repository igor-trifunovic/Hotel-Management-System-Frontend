import { useEffect, useState } from "react";
import { isLoggedIn } from "../services/AuthService";
import { isAbortError } from "../services/api";
import { getMyReservations } from "../services/ReservationService";

function Reservations() {
  const loggedIn = isLoggedIn();

  const [reservations, setReservations] = useState([]);
  const [loadError, setLoadError] = useState("");

  const error = loggedIn
    ? loadError
    : "You must be logged in to view your reservations.";

  useEffect(() => {
    if (!loggedIn) return;

    const controller = new AbortController();

    getMyReservations({ signal: controller.signal })
      .then((data) => {
        setReservations(data || []);
        setLoadError("");
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        console.error(err);
        setLoadError("Unable to load reservations.");
      });

    return () => controller.abort();
  }, [loggedIn]);

  return (
    <div className="page">
      <h2>My Reservations</h2>

      {error && <p className="error-text">{error}</p>}

      {!error && reservations.length === 0 && (
        <p className="empty-state">No reservations yet.</p>
      )}

      {!error && reservations.length > 0 && (
        <div className="reservation-list">
          {reservations.map((res) => (
            <div key={res.id} className="reservation-card">
              <h4>Room {res.roomNumber}</h4>
              <p>Check-in: <strong>{res.checkInDate}</strong></p>
              <p>Check-out: <strong>{res.checkOutDate}</strong></p>
              <p>Total: <strong>{res.totalPrice} €</strong></p>
              <p>
                Status:{" "}
                <span style={{ color: res.status === "CANCELLED" ? "red" : "green", fontWeight: "bold" }}>
                  {res.status}
                </span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Reservations;
