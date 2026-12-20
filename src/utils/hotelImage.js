import { API_BASE_URL } from "../services/api";

export function hotelImage(hotel) {
  if (!hotel?.imageURL) return null;
  try {
    const url = new URL(hotel.imageURL, API_BASE_URL);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
