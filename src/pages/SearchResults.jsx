import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isAbortError } from "../services/api";
import { searchHotels } from "../services/HotelService";
import { countNights } from "../utils/format";
import HotelCard from "../components/HotelCard";

function SearchResults() {
  const [searchParams] = useSearchParams();

  const query = searchParams.get("query");
  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");

  const paramsMissing = !query || !checkIn || !checkOut;
  const requestKey = paramsMissing ? null : `${query}|${checkIn}|${checkOut}`;

  const [state, setState] = useState({ key: null, results: [], error: "" });

  const loading = !paramsMissing && state.key !== requestKey;
  const results = state.key === requestKey ? state.results : [];
  const error = paramsMissing ? "Missing search parameters." : state.error;

  useEffect(() => {
    if (!requestKey) return;

    const controller = new AbortController();

    searchHotels({ query, checkIn, checkOut }, { signal: controller.signal })
      .then((data) => {
        setState({
          key: requestKey,
          results: [...(data || [])].sort(
            (a, b) => (a.minPrice || Infinity) - (b.minPrice || Infinity)
          ),
          error: "",
        });
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        console.error("Search error:", err);
        setState({ key: requestKey, results: [], error: "Unable to load hotels." });
      });

    return () => controller.abort();
  }, [requestKey, query, checkIn, checkOut]);

  return (
    <div className="page">
      <h2>Search results</h2>

      <p className="search-summary">
        Hotel: <strong>{query}</strong> · {checkIn} → {checkOut} · {countNights(checkIn, checkOut)} nights
      </p>

      {loading && <p className="empty-state">Loading hotels...</p>}

      {!loading && error && <p className="error-text">{error}</p>}

      {!loading && !error && results.length === 0 && (
        <p className="empty-state">No hotels found.</p>
      )}

      {!loading && !error && results.length > 0 && (
        <div className="hotel-list">
          {results.map((hotel) => (
            <HotelCard
              key={hotel.id}
              hotel={hotel}
              checkIn={checkIn}
              checkOut={checkOut}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default SearchResults;
