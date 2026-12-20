import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError } from "../services/api";
import {
  cancelStaffReservation,
  getStaffReservations,
  type StaffReservation,
} from "../services/ReceptionService";
import type { Page } from "../types/api";
import { hotelPath, parseHotelId } from "../utils/hotelScope";

const currency = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });

type HotelReservations = { hotelId: number; reservations: Page<StaffReservation> };

export default function ReceptionReservations() {
  const [params, setParams] = useSearchParams();
  const selectedHotelId = parseHotelId(params.get("hotelId"));
  const [loadedResults, setResults] = useState<HotelReservations>();
  const [operationHotelId, setOperationHotelId] = useState<number>();
  const results = loadedResults?.hotelId === selectedHotelId ? loadedResults : undefined;
  const currentOperation = operationHotelId === selectedHotelId;
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState<number>();
  const [busy, setBusy] = useState<"load" | "cancel">();

  async function load(hotelId: number, page: number) {
    setBusy("load");
    setSelectedId(undefined);
    setNotice("");
    setError("");
    try {
      setResults({ hotelId, reservations: await getStaffReservations(hotelId, page) });
    } catch (reason) {
      setResults(undefined);
      if (reason instanceof ApiError && reason.status === 403) {
        setError("You do not have staff access to this hotel.");
      } else if (reason instanceof ApiError && reason.status === 401) {
        setError("Your session has ended. Sign in again to continue.");
      } else {
        setError("Could not load reservations. Try again.");
      }
    } finally {
      setBusy(undefined);
    }
  }

  async function confirmCancellation(hotelId: number, reservationId: number, currentPage: number) {
    setBusy("cancel");
    setError("");
    setNotice("");
    let cancelled = false;
    try {
      await cancelStaffReservation(hotelId, reservationId);
      cancelled = true;
      setResults((current) => current?.hotelId === hotelId ? {
        ...current,
        reservations: {
          ...current.reservations,
          content: current.reservations.content.filter((reservation) => reservation.id !== reservationId),
        },
      } : current);
      setSelectedId(undefined);
      setNotice(`Reservation #${reservationId} cancelled.`);

      let updatedPage = await getStaffReservations(hotelId, currentPage);
      const lastPage = Math.max(0, updatedPage.totalPages - 1);
      if (currentPage > lastPage) {
        updatedPage = await getStaffReservations(hotelId, lastPage);
      }
      setResults({ hotelId, reservations: updatedPage });
    } catch (reason) {
      if (cancelled) {
        setResults(undefined);
        setError("Reservation cancelled. Could not refresh the list. Load reservations again.");
      } else if (reason instanceof ApiError && reason.status === 401) {
        setError("Your session has ended. Sign in again to continue.");
      } else if (reason instanceof ApiError && reason.status === 403) {
        setError("You do not have staff access to cancel reservations for this hotel.");
      } else {
        setError("Could not confirm cancellation. Reload the reservations to check its status.");
      }
    } finally {
      setBusy(undefined);
    }
  }


  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hotelId = Number(new FormData(event.currentTarget).get("hotelId"));
    setResults(undefined);
    if (!Number.isSafeInteger(hotelId) || hotelId <= 0) {
      setError("Enter a valid hotel ID.");
      return;
    }
    setOperationHotelId(hotelId);
    setParams({ hotelId: String(hotelId) });
    void load(hotelId, 0);
  }

  const page = results?.reservations;

  return (
    <main className="page reception-page" aria-busy={Boolean(busy)}>
      <h1>Hotel reservations</h1>
      <Link to={hotelPath("/reception", selectedHotelId)}>New reservation</Link>
      <form aria-label="Look up hotel reservations" onSubmit={search}>
        <fieldset className="reception-fields" disabled={Boolean(busy)}>
          <div className="form-group">
            <label htmlFor="reservation-hotel">Hotel ID</label>
            <input key={selectedHotelId ?? "none"} id="reservation-hotel" name="hotelId" type="number" min="1" defaultValue={selectedHotelId ?? ""} required
              onChange={() => { setResults(undefined); setError(""); setNotice(""); setSelectedId(undefined); }} />
          </div>
          <button type="submit" className="btn btn-primary">
            {busy === "load" ? "Loading…" : "Load reservations"}
          </button>
        </fieldset>
      </form>

      {(currentOperation || !operationHotelId) && error && <p className="error-text" role="alert">{error}</p>}
      {currentOperation && notice && <p role="status">{notice}</p>}
      {results && page && (
        <section aria-label={`Reservations for hotel ${results.hotelId}`}>
          <h2>Hotel {results.hotelId}</h2>
          {page.content.length === 0 && <p>No active reservations on this page.</p>}
          <div className="reservation-list">
            {page.content.map((reservation) => (
              <article className="reservation-card" key={reservation.id}>
                <h3>Reservation #{reservation.id}</h3>
                <p>Guest: {reservation.userName}</p>
                <p>Room: {reservation.roomNumber}</p>
                <p>Check-in: {reservation.checkInDate}</p>
                <p>Check-out: {reservation.checkOutDate}</p>
                <p>Total: {currency.format(reservation.totalPrice)}</p>
                <p>Status: {reservation.status}</p>
                {reservation.status !== "CANCELLED" && (
                  selectedId === reservation.id ? (
                    <div className="reception-fields" role="group"
                      aria-label={`Cancel reservation #${reservation.id}`}>
                      <p>Cancel this reservation and release the room for these dates?</p>
                      <button type="button" className="btn btn-primary" disabled={Boolean(busy)}
                        onClick={() => void confirmCancellation(results.hotelId, reservation.id, page.page)}>
                        {busy === "cancel" ? "Cancelling…" : "Confirm cancellation"}
                      </button>
                      <button type="button" className="btn btn-secondary" disabled={Boolean(busy)}
                        onClick={() => setSelectedId(undefined)}>Keep reservation</button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-secondary" disabled={Boolean(busy)}
                      aria-label={`Cancel reservation #${reservation.id}`}
                      onClick={() => {
                        setSelectedId(reservation.id);
                        setError("");
                        setNotice("");
                      }}>
                      Cancel reservation
                    </button>
                  )
                )}
              </article>
            ))}
          </div>
          {page.totalPages > 1 && (
            <nav className="reception-fields" aria-label="Reservation pages">
              <button type="button" className="btn btn-secondary" disabled={Boolean(busy) || page.page === 0}
                onClick={() => void load(results.hotelId, page.page - 1)}>Previous</button>
              <span>Page {page.page + 1} of {page.totalPages}</span>
              <button type="button" className="btn btn-secondary" disabled={Boolean(busy) || page.last}
                onClick={() => void load(results.hotelId, page.page + 1)}>Next</button>
            </nav>
          )}
        </section>
      )}
    </main>
  );
}
