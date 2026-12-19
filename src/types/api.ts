import { apiFetch } from "../services/api";

export type RoomType = "SINGLE_BED" | "DOUBLE_BED";

export interface Room {
  id: number;
  roomNumber: string;
  roomType: RoomType;
  roomPrice: number;
  roomId: number;
}

/** GET /api/availability — note `roomId`, not `id`. */
export interface AvailableRoom {
  roomId: number;
  roomNumber: string;
  roomType: RoomType;
  price: number;
}

/** GET /api/hotels, GET /api/hotels/{id} */
export interface Hotel {
  id: number;
  name: string;
  location: string;
  description: string;
  imageURL: string | null;
  images: unknown[];
  rooms: Room[];
}

/** GET /api/search */
export interface HotelSearchResult {
  id: number;
  name: string;
  location: string;
  description: string;
  imageURL: string | null;
  availableRooms: number;
  minPrice: number;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export function getHotels({ signal }: { signal?: AbortSignal } = {}) {
  return apiFetch<Hotel[]>("/api/hotels", { signal });
}

export function getAvailability(
  { hotelId, checkIn, checkOut }: { hotelId: string; checkIn: string; checkOut: string },
  { signal }: { signal?: AbortSignal } = {}
) {
  const params = new URLSearchParams({ hotelId, checkIn, checkOut });
  return apiFetch<AvailableRoom[]>(`/api/availability?${params}`, { signal });
}