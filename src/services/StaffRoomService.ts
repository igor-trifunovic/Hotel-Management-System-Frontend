import { apiFetch } from "./api";
import type { RoomType } from "../types/api";

export interface StaffRoom {
  id: number;
  hotelId: number;
  roomNumber: string;
  roomType: RoomType;
  roomPrice: number;
}

export interface CreateStaffRoom {
  hotelId: number;
  roomNumber: string;
  roomType: RoomType;
  price: number;
}

export function getStaffInventory(hotelId: number, signal?: AbortSignal) {
  return apiFetch<StaffRoom[]>(`/api/staff/rooms?hotelId=${hotelId}`, {
    auth: true, signal,
  });
}

export function createStaffRoom(room: CreateStaffRoom) {
  return apiFetch<StaffRoom>("/api/staff/rooms", { auth: true, body: room });
}
