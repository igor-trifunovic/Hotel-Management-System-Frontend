import { apiFetch } from "./api";
import { getStaffInventory } from "./StaffRoomService";
import { getAvailability, type Page } from "../types/api";

export interface ReceptionStay {
  hotelId: number;
  checkIn: string;
  checkOut: string;
}

interface StaffBooking {
  guestId: number;
  roomId: number;
  checkInDate: string;
  checkOutDate: string;
}

export async function getReceptionAvailability(stay: ReceptionStay) {
  const hotelId = String(stay.hotelId);
  await getStaffInventory(stay.hotelId);
  return getAvailability({ ...stay, hotelId });
}

export function createStaffBooking(hotelId: number, booking: StaffBooking) {
  return apiFetch<{ id: number }>(`/api/staff/hotels/${hotelId}/reservations`, {
    auth: true,
    body: booking,
  });
}


export interface StaffReservation {
  id: number;
  roomNumber: string;
  userName: string;
  checkInDate: string;
  checkOutDate: string;
  totalPrice: number;
  status: "CREATED" | "CONFIRMED" | "CANCELLED";
}

export function getStaffReservations(hotelId: number, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(page), size: "20" });
  return apiFetch<Page<StaffReservation>>(
    `/api/staff/hotels/${hotelId}/reservations?${params}`,
    { auth: true, signal }
  );
}

export function cancelStaffReservation(hotelId: number, reservationId: number) {
  return apiFetch<null>(`/api/staff/hotels/${hotelId}/reservations/${reservationId}`, {
    auth: true,
    method: "DELETE",
  });
}
