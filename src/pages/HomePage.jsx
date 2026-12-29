import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { isAbortError } from "../services/api";
import { getHotels } from "../services/HotelService";
import { todayISO } from "../utils/format";
import { hotelImage } from "../utils/hotelImage";

function HotelChoice({ hotel, selected, onSelect }) {
  const image = hotelImage(hotel);
  return (
    <article className="guest-property">
      <Link to={`/hotels/${hotel.id}`} aria-label={`Explore ${hotel.name}`}>
        <div className="guest-property-photo">
          <span aria-hidden="true">{hotel.name?.charAt(0)}</span>
          {image && <img src={image} alt="" loading="lazy"
            onError={event => { event.currentTarget.hidden = true; }} />}
        </div>
        <div className="guest-property-copy">
          {hotel.location && (
            <p className="guest-location">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" aria-hidden="true">
                <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="2.6" />
              </svg>
              {hotel.location}
            </p>
          )}
          <h3>{hotel.name}</h3>
          {hotel.description && <p className="guest-description">{hotel.description}</p>}
          <span className="guest-details">Explore hotel <span aria-hidden="true">↗</span></span>
        </div>
      </Link>
      <label className="guest-select">
        <input type="radio" name="hotelId" value={hotel.id} checked={selected}
          onChange={onSelect} aria-label={hotel.name} />
        {selected ? "Selected" : "Select hotel"}
      </label>
    </article>
  );
}


function HomePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [hotels, setHotels] = useState([]);
  const [hotelId, setHotelId] = useState(params.get("hotelId") || "");
  const [checkIn, setCheckIn] = useState(params.get("checkIn") || "");
  const [checkOut, setCheckOut] = useState(params.get("checkOut") || "");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [dateError, setDateError] = useState("");
  const hotel = hotels.find(item => String(item.id) === hotelId);

  useEffect(() => {
    const controller = new AbortController();
    getHotels({ signal: controller.signal })
      .then(data => {
        setHotels(data);
        setLoading(false);
      })
      .catch(error => {
        if (isAbortError(error)) return;
        setLoadError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  function findRoom(event) {
    event.preventDefault();
    if (!hotel) return;
    if (checkIn < todayISO() || checkOut <= checkIn) {
      setDateError("Choose a check-in today or later and a check-out after check-in.");
      return;
    }
    const dates = new URLSearchParams({ checkIn, checkOut });
    navigate(`/hotels/${hotel.id}?${dates}`);
  }

  return (
    <main className="guest-home">
      <header className="stay-hero">
        <div className="stay-inner">
          <p className="stay-kicker">HMS Hotel Collection</p>
          <h1>A change of <em>scenery.</em></h1>
          <a href="#our-hotels">Discover our hotels <span aria-hidden="true">↓</span></a>
        </div>
      </header>
      <section id="our-hotels" className="stay-inner" aria-labelledby="hotel-choice">
        <h2 id="hotel-choice">Our hotels</h2>
        {loading && <p role="status">Loading hotels…</p>}
        {loadError && <p role="alert">Hotels could not be loaded. Please try again later.</p>}
        {!loading && !loadError && !hotels.length && <p>No hotels are currently listed.</p>}
        {hotels.length > 0 && (
          <form onSubmit={findRoom}>
            <div className="guest-property-grid" role="radiogroup" aria-labelledby="hotel-choice">
              {hotels.map(item => (
                <HotelChoice key={item.id} hotel={item} selected={item === hotel}
                  onSelect={() => {
                    setHotelId(String(item.id));
                    document.getElementById("stay-dates")?.scrollIntoView?.({ block: "nearest" });
                  }} />
              ))}
            </div>
            <fieldset id="stay-dates" className="guest-search" disabled={!hotel}>
              <div aria-live="polite">
                <span className="guest-caption">Your stay</span>
                <h2>{hotel?.name || "Select a hotel above"}</h2>
              </div>
              <label>
                Check-in
                <input type="date" min={todayISO()} value={checkIn} required
                  onChange={event => {
                    setCheckIn(event.target.value);
                    if (checkOut <= event.target.value) setCheckOut("");
                    setDateError("");
                  }} />
              </label>
              <label>
                Check-out
                <input type="date" min={checkIn || todayISO()} value={checkOut} required
                  onChange={event => {
                    setCheckOut(event.target.value);
                    setDateError("");
                  }} />
              </label>
              <button type="submit">Check availability <span aria-hidden="true">→</span></button>
              {dateError && <p role="alert">{dateError}</p>}
            </fieldset>
          </form>
        )}
      </section>
    </main>
  );
}

export default HomePage;
