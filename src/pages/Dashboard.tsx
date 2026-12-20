import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import HotelScopeForm from "../components/HotelScopeForm";
import { ApiError, isAbortError } from "../services/api";
import { getStaffReservations, type StaffReservation } from "../services/ReceptionService";
import { getStaffInventory, type StaffRoom } from "../services/StaffRoomService";
import { hotelPath, parseHotelId } from "../utils/hotelScope";

type DashboardData = {
  rooms: StaffRoom[];
  reservations: StaffReservation[];
  reservationCount: number;
};
type DashboardResult = { key: string; data?: DashboardData; error?: string };

const currency = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });

export default function Dashboard() {
  const [params, setParams] = useSearchParams();
  const hotelId = parseHotelId(params.get("hotelId"));
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<DashboardResult>();
  const requestKey = hotelId ? `${hotelId}:${revision}` : "";
  const current = result?.key === requestKey ? result : undefined;
  const busy = Boolean(hotelId && !current);
  const data = current?.data;

  useEffect(() => {
    if (!hotelId) return;
    const controller = new AbortController();
    Promise.all([
      getStaffInventory(hotelId, controller.signal),
      getStaffReservations(hotelId, 0, controller.signal),
    ]).then(([rooms, page]) => {
      if (controller.signal.aborted) return;
      setResult({
        key: requestKey,
        data: { rooms, reservations: page.content.slice(0, 5), reservationCount: page.totalElements },
      });
    }).catch((reason: unknown) => {
      if (isAbortError(reason) || controller.signal.aborted) return;
      const error = reason instanceof ApiError && reason.status === 403
        ? "You do not have staff access to this hotel."
        : "Could not load the hotel overview. Try again.";
      setResult({ key: requestKey, error });
    });
    return () => controller.abort();
  }, [hotelId, requestKey]);

  function selectHotel(id: number) {
    if (id !== hotelId) {
      setParams({ hotelId: String(id) });
      return;
    }
    setRevision((value) => value + 1);
  }

  return (
    <main className="ops-page" aria-busy={busy}>
      <div className="ops-page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Manage your hotel's rooms and reservations in one place.</p>
        </div>
        <Link to={hotelPath("/reception", hotelId)} className="btn btn-primary">+ New reservation</Link>
      </div>

      <section className="ops-panel ops-scope-panel">
        <div>
          <h2>Select a hotel</h2>
          <p>Enter the ID of a hotel assigned to your staff account.</p>
        </div>
        <HotelScopeForm hotelId={hotelId} busy={busy} onSelect={selectHotel} />
      </section>

      {current?.error && <p className="ops-error" role="alert">{current.error}</p>}

      <section className="ops-metrics" aria-label="Hotel overview">
        <article className="ops-metric">
          <span>Total rooms</span>
          <strong>{data ? data.rooms.length : "—"}</strong>
          <Link to={hotelPath("/rooms", hotelId)}>Room inventory <span aria-hidden="true">→</span></Link>
        </article>
        <article className="ops-metric">
          <span>Active reservations</span>
          <strong>{data ? data.reservationCount : "—"}</strong>
          <Link to={hotelPath("/reception/reservations", hotelId)}>View reservations <span aria-hidden="true">→</span></Link>
        </article>
        <article className="ops-metric">
          <span>Room types</span>
          <strong>{data ? new Set(data.rooms.map(room => room.roomType)).size : "—"}</strong>
          <Link to={hotelPath("/reception", hotelId)}>Check availability <span aria-hidden="true">→</span></Link>
        </article>
      </section>

      <section className="ops-panel">
        <div className="ops-section-heading">
          <div>
            <h2>Reservations</h2>
            <p>Latest check-in dates across non-cancelled reservations.</p>
          </div>
          <Link className="btn btn-secondary btn-sm" to={hotelPath("/reception/reservations", hotelId)}>View all</Link>
        </div>
        {busy && <p className="ops-empty" role="status">Loading hotel overview…</p>}
        {!busy && !data && <p className="ops-empty">Select an authorized hotel to view its reservations.</p>}
        {data && data.reservations.length === 0 && <p className="ops-empty">No active reservations for this hotel.</p>}
        {data && data.reservations.length > 0 && (
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead><tr><th>Reservation</th><th>Guest</th><th>Room</th><th>Check-in</th><th>Check-out</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {data.reservations.map(reservation => (
                  <tr key={reservation.id}>
                    <th scope="row">#{reservation.id}</th>
                    <td>{reservation.userName}</td>
                    <td>{reservation.roomNumber}</td>
                    <td>{reservation.checkInDate}</td>
                    <td>{reservation.checkOutDate}</td>
                    <td>{currency.format(reservation.totalPrice)}</td>
                    <td><span className="ops-status">{reservation.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
