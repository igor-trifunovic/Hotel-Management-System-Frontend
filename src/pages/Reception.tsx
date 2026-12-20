import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError } from "../services/api";
import {
  createStaffBooking,
  getReceptionAvailability,
  type ReceptionStay,
} from "../services/ReceptionService";
import type { AvailableRoom } from "../types/api";
import { todayISO } from "../utils/format";
import { hotelPath, parseHotelId } from "../utils/hotelScope";

type SearchResult = { stay: ReceptionStay; rooms: AvailableRoom[] };

const currency = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });
const roomTypeLabels = { SINGLE_BED: "Single bed", DOUBLE_BED: "Double bed" };

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session has ended. Sign in again to continue.";
    if (error.status === 403) return "You do not have staff access to this hotel.";
    if (error.status === 404) return "The selected guest or room could not be found.";
    if (error.status === 400) return "Check the IDs and stay dates, then try again.";
  }
  return fallback;
}

export default function Reception() {
  const [params, setParams] = useSearchParams();
  const selectedHotelId = parseHotelId(params.get("hotelId"));
  const [searchResult, setResults] = useState<SearchResult>();
  const [operationHotelId, setOperationHotelId] = useState<number>();
  const results = searchResult?.stay.hotelId === selectedHotelId ? searchResult : undefined;
  const currentOperation = operationHotelId === selectedHotelId;
  const [busy, setBusy] = useState<"search" | "book">();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sessionEnded, setSessionEnded] = useState(false);

  function showError(reason: unknown, fallback: string) {
    setError(errorMessage(reason, fallback));
    setSessionEnded(reason instanceof ApiError && reason.status === 401);
    if (reason instanceof ApiError && (reason.status === 401 || reason.status === 403)) {
      setResults(undefined);
    }
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const hotelId = Number(form.get("hotelId"));
    const checkIn = String(form.get("checkIn"));
    const checkOut = String(form.get("checkOut"));
    setMessage("");
    setError("");
    setSessionEnded(false);
    setResults(undefined);

    if (!Number.isSafeInteger(hotelId) || hotelId <= 0) {
      setError("Enter a valid hotel ID.");
      return;
    }
    if (checkOut <= checkIn) {
      setError("Check-out must be after check-in.");
      return;
    }

    setOperationHotelId(hotelId);
    setParams({ hotelId: String(hotelId) });
    const stay = { hotelId, checkIn, checkOut };
    setBusy("search");
    try {
      setResults({ stay, rooms: await getReceptionAvailability(stay) });
    } catch (reason) {
      showError(reason, "Could not check availability. Try again.");
    } finally {
      setBusy(undefined);
    }
  }

  async function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!results) return;
    const form = new FormData(event.currentTarget);
    const guestId = Number(form.get("guestId"));
    const roomId = Number(form.get("roomId"));
    setMessage("");
    setError("");

    if (!Number.isSafeInteger(guestId) || guestId <= 0) {
      setError("Enter a valid guest ID.");
      return;
    }
    if (!results.rooms.some((room) => room.roomId === roomId)) {
      setError("Select an available room.");
      return;
    }

    const { stay, rooms } = results;
    setBusy("book");
    try {
      const reservation = await createStaffBooking(stay.hotelId, {
        guestId,
        roomId,
        checkInDate: stay.checkIn,
        checkOutDate: stay.checkOut,
      });
      setResults({ stay, rooms: rooms.filter((room) => room.roomId !== roomId) });
      setMessage(`Reservation #${reservation.id} created.`);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) {
        setResults({ stay, rooms: rooms.filter((room) => room.roomId !== roomId) });
        setError("That room was just booked for these dates. Choose another room or check availability again.");
      } else {
        showError(reason, "Could not confirm the reservation. Check the guest’s reservations before retrying.");
      }
    } finally {
      setBusy(undefined);
    }
  }

  function clearSearch() {
    setResults(undefined);
    setError("");
    setMessage("");
  }

  return (
    <main className="page reception-page">
      <h1>New reservation</h1>
      <Link to={hotelPath("/reception/reservations", selectedHotelId)}>Hotel reservations</Link>
      <form aria-label="Check room availability" onSubmit={search} onChange={clearSearch}>
        <fieldset className="reception-fields" disabled={Boolean(busy) || sessionEnded}>
          <div className="form-group">
            <label htmlFor="reception-hotel">Hotel ID</label>
            <input key={selectedHotelId ?? "none"} id="reception-hotel" name="hotelId" type="number" min="1" defaultValue={selectedHotelId ?? ""} required />
          </div>
          <div className="form-group">
            <label htmlFor="reception-check-in">Check-in</label>
            <input id="reception-check-in" name="checkIn" type="date" min={todayISO()} required />
          </div>
          <div className="form-group">
            <label htmlFor="reception-check-out">Check-out</label>
            <input id="reception-check-out" name="checkOut" type="date" min={todayISO()} required />
          </div>
          <button type="submit" className="btn btn-primary">
            {busy === "search" ? "Checking…" : "Check availability"}
          </button>
        </fieldset>
      </form>

      {(currentOperation || !operationHotelId) && error && <p className="error-text" role="alert">{error}</p>}
      {sessionEnded && <Link to="/staff/login">Sign in</Link>}
      {currentOperation && message && <p role="status">{message}</p>}
      {results && (results.rooms.length === 0 ? (
        <p>No rooms available for these dates.</p>
      ) : (
        <form aria-label="Create a reservation" onSubmit={book}>
          <fieldset className="reception-fields" disabled={Boolean(busy)}>
            <div className="form-group">
              <label htmlFor="reception-room">Available room</label>
              <select id="reception-room" name="roomId" defaultValue="" required>
                <option value="" disabled>Select room</option>
                {results.rooms.map((room) => (
                  <option key={room.roomId} value={room.roomId}>
                    {room.roomNumber} · {roomTypeLabels[room.roomType]} · {currency.format(room.price)} per night
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="reception-guest">Guest ID</label>
              <input id="reception-guest" name="guestId" type="number" min="1" required />
            </div>
            <button type="submit" className="btn btn-primary">
              {busy === "book" ? "Booking…" : "Book room"}
            </button>
          </fieldset>
        </form>
      ))}
    </main>
  );
}
