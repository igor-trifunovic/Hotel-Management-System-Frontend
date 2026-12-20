import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL, isAbortError } from "../services/api";
import { getHotels } from "../services/HotelService";
import { todayISO } from "../utils/format";


function hotelImage(hotel) {
  if (!hotel?.imageURL) return null;
  try {
    const url = new URL(hotel.imageURL, API_BASE_URL);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function HomePage() {
  const navigate = useNavigate();
  const [hotels, setHotels] = useState([]);
  const [hotelId, setHotelId] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [dateError, setDateError] = useState("");
  const hotel = hotels.find(item => String(item.id) === hotelId) ?? hotels[0];
  const image = hotelImage(hotel);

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
    if (checkIn < todayISO() || checkOut <= checkIn) {
      setDateError("Choose a check-out date after check-in.");
      return;
    }
    if (!hotel) return;
    const dates = new URLSearchParams({ checkIn, checkOut });
    navigate(`/hotels/${hotel.id}?${dates}`);
  }

  return (
    <main className="guest-home">
      <section className="guest-hero">
        {image && <img key={image} className="guest-hero-image" src={image} alt=""
          onError={event => { event.currentTarget.hidden = true; }} />}
        <div className="guest-hero-copy">
          {hotel?.location && <p className="guest-location">{hotel.location}</p>}
          <h1>{hotel?.name || "Find your perfect stay"}</h1>
          <p>{hotel?.description || "Discover our hotels and find an available room for your next stay."}</p>
        </div>
      </section>

      <section className="guest-search" aria-labelledby="guest-search-heading">
        <h2 id="guest-search-heading">Find a room</h2>
        <form className="guest-search-form" onSubmit={findRoom}>
          <div>
            <label htmlFor="guest-hotel">Hotel</label>
            <select id="guest-hotel" required value={hotel ? String(hotel.id) : ""}
              disabled={!hotels.length} onChange={event => setHotelId(event.target.value)}>
              {!hotels.length && <option value="">{loading ? "Loading hotels…" : "No hotels available"}</option>}
              {hotels.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="guest-check-in">Check-in</label>
            <input id="guest-check-in" type="date" min={todayISO()} value={checkIn} required
              onChange={event => { setCheckIn(event.target.value); setDateError(""); }} />
          </div>
          <div>
            <label htmlFor="guest-check-out">Check-out</label>
            <input id="guest-check-out" type="date" min={checkIn || todayISO()} value={checkOut} required
              onChange={event => { setCheckOut(event.target.value); setDateError(""); }} />
          </div>
          <button type="submit" className="guest-search-button" disabled={!hotel}>Find a room</button>
        </form>
        {dateError && <p role="alert">{dateError}</p>}
        {loadError && <p role="alert">Hotels could not be loaded. Please try again later.</p>}
      </section>

      <section className="guest-properties">
        <h2>Explore our hotels</h2>
        {loading && <p role="status">Loading hotels…</p>}
        {!loading && !loadError && !hotels.length && <p>No hotels are currently listed.</p>}
        <div className="guest-property-grid">
          {hotels.map(item => (
            <article key={item.id} className="guest-property">
              {hotelImage(item) && <img src={hotelImage(item)} alt={item.name} loading="lazy"
                onError={event => { event.currentTarget.hidden = true; }} />}
              <div>
                <p className="guest-property-location">{item.location}</p>
                <h3>{item.name}</h3>
                <Link to={`/hotels/${item.id}`}>Explore hotel <span aria-hidden="true">→</span></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

    </main>
  );
}

export default HomePage;
