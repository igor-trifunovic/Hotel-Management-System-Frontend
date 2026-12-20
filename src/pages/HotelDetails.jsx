import { useEffect, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom";
import { isLoggedIn } from "../services/AuthService";
import { isAbortError } from "../services/api";
import { getAvailability, getHotel, getRooms } from "../services/HotelService";
import { createReservation } from "../services/ReservationService";
import { countNights, formatEuro } from "../utils/format";
import { useToast } from "../components/toast-context";

function HotelDetails() {
  const { hotelId } = useParams();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");

  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [availability, setAvailability] = useState({ key: null, roomIds: [] });
  const [reservingRoomId, setReservingRoomId] = useState(null);
  // Bumped after a successful booking so availability is re-fetched.
  const [refreshToken, setRefreshToken] = useState(0);

  const hasDates = Boolean(checkIn && checkOut);
  const nights = hasDates ? countNights(checkIn, checkOut) : 0;
  const availabilityKey = hasDates
    ? `${hotelId}|${checkIn}|${checkOut}|${refreshToken}`
    : null;

  const availabilityLoading = hasDates && availability.key !== availabilityKey;
  const availableRoomIds =
    availability.key === availabilityKey ? availability.roomIds : [];

  useEffect(() => {
    const controller = new AbortController();

    getHotel(hotelId, { signal: controller.signal })
      .then(data => setHotel(data))
      .catch(err => {
        if (isAbortError(err)) return;
        console.error("Failed to load hotel:", err);
      });

    return () => controller.abort();
  }, [hotelId])

  useEffect(() => {
    const controller = new AbortController();

    getRooms(hotelId, { signal: controller.signal })
      .then(data => setRooms(data || []))
      .catch(err => {
        if (isAbortError(err)) return;
        console.error("Failed to load rooms:", err);
      });

    return () => controller.abort();
  }, [hotelId])

  useEffect(() => {
    if (!availabilityKey) return;

    const controller = new AbortController();

    getAvailability({ hotelId, checkIn, checkOut }, { signal: controller.signal })
      .then(data =>
        setAvailability({
          key: availabilityKey,
          // /api/availability returns roomId; /api/rooms returns id.
          roomIds: (data || []).map(room => room.roomId),
        })
      )
      .catch(err => {
        if (isAbortError(err)) return;
        console.error("Availability error:", err);
        setAvailability({ key: availabilityKey, roomIds: [] });
      });

    return () => controller.abort();
  }, [availabilityKey, hotelId, checkIn, checkOut])

  function handleReserve(roomId) {
    if (!isLoggedIn()) {
      toast.error("You need to be signed in to reserve a room.");
      return;
    }

    setReservingRoomId(roomId);

    createReservation({ roomId, checkInDate: checkIn, checkOutDate: checkOut })
      .then(() => {
        toast.success("Room reserved. You can see it under My Reservations.");
        // Re-check availability so the room cannot be booked twice.
        setRefreshToken(token => token + 1);
      })
      .catch(err => toast.error(err.message || "The reservation could not be completed."))
      .finally(() => setReservingRoomId(null));
  }

  if (!hotel) {
    return <p className="empty-state">Loading hotel…</p>;
  }

  return (
    <div className="hotel-detail">
      <header className="hotel-detail-hero">
        {hotel.imageURL ? (
          <img
            className="hotel-detail-image"
            src={hotel.imageURL}
            alt={hotel.name}
          />
        ) : (
          <div className="hotel-detail-image hotel-detail-image-empty" aria-hidden="true">
            <span>🏨</span>
          </div>
        )}

        <div className="hotel-detail-intro">
          <h1 className="hotel-detail-name">{hotel.name}</h1>
          <p className="hotel-detail-location">{hotel.location}</p>

          {hotel.description && (
            <p className="hotel-detail-description">{hotel.description}</p>
          )}

          {hasDates ? (
            <p className="hotel-detail-stay">
              <strong>{checkIn}</strong> → <strong>{checkOut}</strong>
              <span className="hotel-detail-nights">
                {nights} {nights === 1 ? "night" : "nights"}
              </span>
            </p>
          ) : (
            <p className="hotel-detail-stay">
              <Link to="/booking" className="btn-link">
                Pick your dates
              </Link>{" "}
              to check availability and prices.
            </p>
          )}
        </div>
      </header>

      <section className="room-section">
        <h2 className="room-section-title">
          Rooms <span className="room-count">{rooms.length}</span>
        </h2>

        {rooms.length === 0 ? (
          <p className="empty-state">No rooms listed for this hotel yet.</p>
        ) : (
          <ul className="room-list">
            {rooms.map(room => {
              const isAvailable = availableRoomIds.includes(room.id);
              const total = nights > 0 ? room.roomPrice * nights : null;
              const isReserving = reservingRoomId === room.id;

              return (
                <li key={room.id} className="room-item">
                  <div className="room-item-main">
                    <h3 className="room-item-name">Room {room.roomNumber}</h3>

                    {hasDates && availabilityLoading && (
                      <span className="badge badge-muted">Checking availability…</span>
                    )}
                    {hasDates && !availabilityLoading && isAvailable && (
                      <span className="badge badge-ok">Available</span>
                    )}
                    {hasDates && !availabilityLoading && !isAvailable && (
                      <span className="badge badge-muted">Not available</span>
                    )}
                    {!hasDates && (
                      <span className="badge badge-muted">Select dates</span>
                    )}
                  </div>

                  <div className="room-item-price">
                    <span className="room-item-rate">
                      {formatEuro(room.roomPrice)}
                    </span>
                    <span className="room-item-unit">per night</span>
                    {total !== null && (
                      <span className="room-item-total">
                        {formatEuro(total)} total
                      </span>
                    )}
                  </div>

                  <div className="room-item-action">
                    {hasDates && !availabilityLoading && isAvailable && (
                      <button
                        className="btn btn-primary"
                        onClick={() => handleReserve(room.id)}
                        disabled={isReserving}
                      >
                        {isReserving ? "Reserving…" : "Reserve"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export default HotelDetails;
