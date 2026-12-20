import { type FormEvent } from "react";
import { parseHotelId } from "../utils/hotelScope";

interface Props {
  hotelId?: number;
  busy?: boolean;
  onSelect: (hotelId: number) => void;
  buttonLabel?: string;
}

export default function HotelScopeForm({
  hotelId, busy, onSelect, buttonLabel = "Load hotel",
}: Props) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = parseHotelId(String(new FormData(event.currentTarget).get("hotelId")));
    if (id) onSelect(id);
  }

  return (
    <form className="ops-scope-form" onSubmit={submit} aria-label="Select hotel">
      <div className="form-group">
        <label htmlFor="ops-hotel-id">Hotel ID</label>
        <input key={hotelId ?? "none"} id="ops-hotel-id" name="hotelId" type="number" min="1"
          max={Number.MAX_SAFE_INTEGER} step="1" defaultValue={hotelId ?? ""} placeholder="Enter hotel ID" required disabled={busy} />
      </div>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? "Loading…" : buttonLabel}
      </button>
    </form>
  );
}
