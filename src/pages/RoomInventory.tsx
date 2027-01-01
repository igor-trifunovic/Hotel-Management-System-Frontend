import { useEffect, useState, type FormEvent } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import HotelScopeForm from "../components/HotelScopeForm";
import { ApiError, isAbortError } from "../services/api";
import { createStaffRoom, getStaffInventory, type StaffRoom } from "../services/StaffRoomService";
import { parseHotelId } from "../utils/hotelScope";
import type { RoomType } from "../types/api";

type InventoryResult = { key: string; rooms?: StaffRoom[]; error?: string };
const currency = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });
const roomTypes: Record<RoomType, string> = { SINGLE_BED: "Single bed", DOUBLE_BED: "Double bed" };

export default function RoomInventory() {
  const { manager } = useOutletContext<{ manager: boolean }>();
  const [params, setParams] = useSearchParams();
  const hotelId = parseHotelId(params.get("hotelId"));
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<InventoryResult>();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const requestKey = hotelId ? `${hotelId}:${revision}` : "";
  const current = result?.key === requestKey ? result : undefined;
  const loading = Boolean(hotelId && !current);

  useEffect(() => {
    if (!hotelId) return;
    const controller = new AbortController();
    getStaffInventory(hotelId, controller.signal).then(rooms => {
      if (!controller.signal.aborted) setResult({ key: requestKey, rooms });
    }).catch((reason: unknown) => {
      if (isAbortError(reason) || controller.signal.aborted) return;
      setResult({
        key: requestKey,
        error: reason instanceof ApiError && reason.status === 403
          ? "You do not have staff access to this hotel."
          : "Could not load room inventory. Try again.",
      });
    });
    return () => controller.abort();
  }, [hotelId, requestKey]);

  function selectHotel(id: number) {
    setNotice("");
    setError("");
    if (id !== hotelId) {
      setParams({ hotelId: String(id) });
      return;
    }
    setRevision(value => value + 1);
  }

  async function addRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hotelId || !current?.rooms) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const roomNumber = String(values.get("roomNumber")).trim();
    const roomType = String(values.get("roomType")) as RoomType;
    const price = Number(values.get("price"));
    setError("");
    setNotice("");
    if (!roomNumber || !(roomType in roomTypes) || !Number.isFinite(price) || price <= 0) {
      setError("Enter a room number, room type and positive nightly price.");
      return;
    }
    setAdding(true);
    try {
      await createStaffRoom({ hotelId, roomNumber, roomType, price });
      form.reset();
      setNotice(`Room ${roomNumber} added.`);
      setRevision(value => value + 1);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 403) {
        setResult({ key: requestKey, error: "You do not have staff access to this hotel." });
      } else {
        setError(reason instanceof ApiError && reason.status === 409
          ? "This hotel already has a room with that number."
          : "Could not add the room. Try again.");
      }
    } finally {
      setAdding(false);
    }
  }

  return (
    <main className="ops-page" aria-busy={loading || adding}>
      <div className="ops-page-heading">
        <div><h1>Room inventory</h1><p>View and maintain the rooms of your hotel.</p></div>
      </div>
      <section className="ops-panel ops-scope-panel">
        <div><h2>Hotel inventory</h2><p>Select the hotel whose rooms you want to manage.</p></div>
        <HotelScopeForm hotelId={hotelId} busy={loading || adding} onSelect={selectHotel} buttonLabel="Load rooms" />
      </section>
      {current?.error && <p className="ops-error" role="alert">{current.error}</p>}
      {error && <p className="ops-error" role="alert">{error}</p>}
      {notice && <p className="ops-notice" role="status">{notice}</p>}
      {loading && <p className="ops-empty" role="status">Loading room inventory…</p>}
      {!hotelId && <p className="ops-empty">Select a hotel to view its room inventory.</p>}
      {current?.rooms && (
        <>
          <section className="ops-panel">
            <div className="ops-section-heading"><h2>Rooms ({current.rooms.length})</h2></div>
            {current.rooms.length === 0 ? <p className="ops-empty">No rooms have been added to this hotel.</p> : (
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Room number</th><th>Room type</th><th>Nightly price</th></tr></thead>
                  <tbody>
                    {current.rooms.map(room => (
                      <tr key={room.id}>
                        <th scope="row">{room.roomNumber}</th>
                        <td>{roomTypes[room.roomType]}</td>
                        <td>{currency.format(room.roomPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          {manager && (
          <section className="ops-panel">
            <div className="ops-section-heading"><h2>Add room</h2></div>
            <form onSubmit={addRoom} aria-label="Add room">
              <fieldset className="reception-fields" disabled={adding}>
                <div className="form-group">
                  <label htmlFor="room-number">Room number</label>
                  <input id="room-number" name="roomNumber" maxLength={20} required />
                </div>
                <div className="form-group">
                  <label htmlFor="room-type">Room type</label>
                  <select id="room-type" name="roomType" required defaultValue="SINGLE_BED">
                    <option value="SINGLE_BED">Single bed</option>
                    <option value="DOUBLE_BED">Double bed</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="room-price">Nightly price (EUR)</label>
                  <input id="room-price" name="price" type="number" min="0.01" max="99999999.99" step="0.01" required />
                </div>
                <button className="btn btn-primary" type="submit">{adding ? "Adding…" : "Add room"}</button>
              </fieldset>
            </form>
          </section>
          )}
        </>
      )}
    </main>
  );
}
