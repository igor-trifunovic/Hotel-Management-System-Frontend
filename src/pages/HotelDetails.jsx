import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { isLoggedIn } from "../services/AuthService";
import { ApiError, isAbortError } from "../services/api";
import { getAvailability, getHotel, getRooms } from "../services/HotelService";
import { createReservation } from "../services/ReservationService";
import { countNights, formatEuro, todayISO } from "../utils/format";
import { hotelImage } from "../utils/hotelImage";
import { useToast } from "../components/toast-context";

const roomTypeLabels = {
  SINGLE_BED: "Single-bed room",
  DOUBLE_BED: "Double-bed room",
};

function groupRoomOffers(rooms) {
  const offers = new Map();
  for (const room of rooms) {
    // Rooms sharing a type and nightly price form one currently bookable offer.
    const key = `${room.roomType}:${room.price}`;
    const existing = offers.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      offers.set(key, { ...room, key, count: 1 });
    }
  }
  return [...offers.values()].sort((first, second) => first.price - second.price);
}

function HotelDetails() {
  const { hotelId } = useParams();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");
  const hasDates = Boolean(checkIn && checkOut);
  const nights = hasDates ? countNights(checkIn, checkOut) : 0;
  const validDates = hasDates && checkIn >= todayISO() && nights > 0;
  const invalidDates = Boolean(checkIn || checkOut) && !validDates;

  const [hotelResult, setHotelResult] = useState(null);
  const [roomResult, setRoomResult] = useState(null);
  const [reservingOffer, setReservingOffer] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const hotel = hotelResult?.id === hotelId ? hotelResult.hotel : null;
  const hotelError = hotelResult?.id === hotelId && hotelResult.error;
  const requestKey = JSON.stringify([hotelId, checkIn, checkOut, refreshToken]);
  const current = roomResult?.key === requestKey ? roomResult : null;
  const offers = current?.offers ?? [];

  useEffect(() => {
    const controller = new AbortController();
    getHotel(hotelId, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setHotelResult({ id: hotelId, hotel: data });
    }).catch(error => {
      if (!isAbortError(error) && !controller.signal.aborted) {
        setHotelResult({ id: hotelId, error: "Could not load this hotel." });
      }
    });
    return () => controller.abort();
  }, [hotelId]);

  useEffect(() => {
    if (invalidDates) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const request = validDates
      ? getAvailability({ hotelId, checkIn, checkOut }, options)
      : getRooms(hotelId, options).then(rooms => rooms.map(room => ({
        roomId: room.id, roomType: room.roomType, price: room.roomPrice,
      })));

    request.then(rooms => {
      if (!controller.signal.aborted) {
        setRoomResult({ key: requestKey, offers: groupRoomOffers(rooms) });
      }
    }).catch(error => {
      if (!isAbortError(error) && !controller.signal.aborted) {
        setRoomResult({ key: requestKey, error: validDates
          ? "Could not check room availability. Please try again."
          : "Could not load room types. Please try again." });
      }
    });
    return () => controller.abort();
  }, [hotelId, checkIn, checkOut, validDates, invalidDates, requestKey]);

  function handleReserve(offer) {
    if (!isLoggedIn()) {
      toast.error("You need to be signed in to reserve a room.");
      return;
    }
    if (!validDates || reservingOffer) return;

    setReservingOffer(offer.key);
    createReservation({ roomId: offer.roomId, checkInDate: checkIn, checkOutDate: checkOut })
      .then(() => {
        toast.success("Room reserved. You can see it under My Reservations.");
        setRefreshToken(token => token + 1);
      })
      .catch(error => {
        if (error instanceof ApiError && error.status === 409) {
          toast.error("That room was just booked. Please review the updated availability.");
          setRefreshToken(token => token + 1);
        } else {
          toast.error(error.message || "The reservation could not be completed.");
        }
      })
      .finally(() => setReservingOffer(null));
  }

  if (hotelError) return <p className="empty-state" role="alert">{hotelError}</p>;
  if (!hotel) return <p className="empty-state" role="status">Loading hotel…</p>;

  const image = hotelImage(hotel);
  const search = new URLSearchParams({ hotelId });
  if (validDates) {
    search.set("checkIn", checkIn);
    search.set("checkOut", checkOut);
  }

  return (
    <main className="hotel-detail">
      <header className="hotel-detail-hero">
        {image ? (
          <img className="hotel-detail-image" src={image} alt={hotel.name}
            onError={event => { event.currentTarget.hidden = true; }} />
        ) : (
          <div className="hotel-detail-image hotel-detail-image-empty" aria-hidden="true" />
        )}
        <div className="hotel-detail-intro">
          <h1 className="hotel-detail-name">{hotel.name}</h1>
          <p className="hotel-detail-location">{hotel.location}</p>
          {hotel.description && <p className="hotel-detail-description">{hotel.description}</p>}

          {validDates && (
            <p className="hotel-detail-stay">
              <strong>{checkIn}</strong> → <strong>{checkOut}</strong>
              <span className="hotel-detail-nights">{nights} {nights === 1 ? "night" : "nights"}</span>
            </p>
          )}
          <Link to={`/?${search}`} className="btn-link">
            {validDates ? "Change dates" : "Pick your dates"}
          </Link>
        </div>
      </header>

      <section className="room-section" aria-labelledby="room-section-title">
        <h2 className="room-section-title" id="room-section-title">
          {validDates ? "Available rooms" : "Room types"}
        </h2>
        {invalidDates && <p role="alert" className="empty-state">Choose valid future stay dates to check availability.</p>}
        {!invalidDates && !current && <p role="status" className="empty-state">{validDates ? "Checking availability…" : "Loading room types…"}</p>}
        {current?.error && (
          <div className="empty-state" role="alert">
            <p>{current.error}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRefreshToken(token => token + 1)}>Try again</button>
          </div>
        )}
        {current && !current.error && offers.length === 0 && (
          <p className="empty-state">{validDates ? "No rooms available for these dates." : "No rooms listed for this hotel yet."}</p>
        )}
        {offers.length > 0 && (
          <ul className="room-list">
            {offers.map(offer => (
              <li key={offer.key} className="room-item">
                <div className="room-item-main">
                  <h3 className="room-item-name">{roomTypeLabels[offer.roomType] ?? offer.roomType}</h3>
                  {validDates && <span className="badge badge-ok">{offer.count} {offer.count === 1 ? "room" : "rooms"} available</span>}
                  {!validDates && <span className="badge badge-muted">Select dates</span>}
                </div>

                <div className="room-item-price">
                  <span className="room-item-rate">{formatEuro(offer.price)}</span>
                  <span className="room-item-unit">per night</span>
                  {validDates && <span className="room-item-total">{formatEuro(offer.price * nights)} total</span>}
                </div>

                {validDates && (
                  <div className="room-item-action">
                    <button className="btn btn-primary" onClick={() => handleReserve(offer)} disabled={Boolean(reservingOffer)}>
                      {reservingOffer === offer.key ? "Reserving…" : "Reserve"}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default HotelDetails;
