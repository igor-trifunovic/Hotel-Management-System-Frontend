import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { isAbortError } from "../services/api";
import { getHotelSuggestions } from "../services/HotelService";
import { todayISO } from "../utils/format";

function SearchForm() {
  const [query, setQuery] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [errors, setErrors] = useState({});

  const navigate = useNavigate();

  const today = todayISO();
  const queryIsSearchable = query.length >= 3;
  const visibleSuggestions =
    queryIsSearchable && showSuggestions ? suggestions : [];

  function validate() {
    const found = {};

    if (!query.trim()) {
      found.query = "Enter a hotel name or city.";
    }

    if (!checkIn) {
      found.checkIn = "Choose a check-in date.";
    } else if (checkIn < today) {
      found.checkIn = "Check-in cannot be in the past.";
    }

    if (!checkOut) {
      found.checkOut = "Choose a check-out date.";
    } else if (checkIn && checkOut <= checkIn) {
      found.checkOut = "Check-out must be after check-in.";
    }

    return found;
  }

  const handleSubmit = (e) => {
    e.preventDefault();

    const found = validate();
    setErrors(found);

    const firstInvalid = ["query", "checkIn", "checkOut"].find(
      (field) => found[field]
    );

    if (firstInvalid) {
      document.getElementById(`search-${firstInvalid}`)?.focus();
      return;
    }

    navigate(
      `/search?query=${encodeURIComponent(query)}&checkIn=${checkIn}&checkOut=${checkOut}`
    );
  }

  // Clear a field's error as soon as the user edits it.
  function clearError(field) {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  const handleSuggestionClick = (suggestion) => {
    setQuery(suggestion.name);
    setSuggestions([]);
    setShowSuggestions(false);
    clearError("query");
  }

  useEffect(() => {
    if (!queryIsSearchable) return;

    const controller = new AbortController();

    const timer = setTimeout(() => {
      getHotelSuggestions(query, { signal: controller.signal })
        .then(data => {
          setSuggestions(data || []);
          setShowSuggestions(true);
        })
        .catch(err => {
          if (isAbortError(err)) return;
          setSuggestions([]);
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, queryIsSearchable]);

  return (
    <form className="search-form" onSubmit={handleSubmit} noValidate>
      <div className="form-group" style={{ position: "relative" }}>
        <label htmlFor="search-query">Hotel or destination</label>
        <input
          id="search-query"
          type="text"
          placeholder="Enter hotel name or city"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            clearError("query");
          }}
          aria-invalid={Boolean(errors.query)}
          aria-describedby={errors.query ? "search-query-error" : undefined}
        />
        {visibleSuggestions.length > 0 && (
          <ul className="suggestions-dropdown">
            {visibleSuggestions.map(s => (
              <li key={s.id}>
                <button
                  type="button"
                  onMouseDown={() => handleSuggestionClick(s)}
                >
                  <strong>{s.name}</strong> — {s.location}
                </button>
              </li>
            ))}
          </ul>
        )}
        {errors.query && (
          <p className="field-error" id="search-query-error">
            {errors.query}
          </p>
        )}
      </div>

      <div className="form-group">
        <label htmlFor="search-checkIn">Check In</label>
        <input
          id="search-checkIn"
          type="date"
          min={today}
          value={checkIn}
          onChange={(e) => {
            setCheckIn(e.target.value);
            clearError("checkIn");
          }}
          aria-invalid={Boolean(errors.checkIn)}
          aria-describedby={errors.checkIn ? "search-checkIn-error" : undefined}
        />
        {errors.checkIn && (
          <p className="field-error" id="search-checkIn-error">
            {errors.checkIn}
          </p>
        )}
      </div>

      <div className="form-group">
        <label htmlFor="search-checkOut">Check Out</label>
        <input
          id="search-checkOut"
          type="date"
          min={checkIn || today}
          value={checkOut}
          onChange={(e) => {
            setCheckOut(e.target.value);
            clearError("checkOut");
          }}
          aria-invalid={Boolean(errors.checkOut)}
          aria-describedby={errors.checkOut ? "search-checkOut-error" : undefined}
        />
        {errors.checkOut && (
          <p className="field-error" id="search-checkOut-error">
            {errors.checkOut}
          </p>
        )}
      </div>

      <button type="submit" className="btn btn-primary btn-lg">
        Search
      </button>
    </form>
  );
}

export default SearchForm;
