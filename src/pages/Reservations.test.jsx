import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Reservations from "./Reservations";
import { saveToken } from "../services/token";

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("displays the flat reservation response returned by the guest API", async () => {
  saveToken("guest-session");
  const fetchReservations = vi.fn().mockResolvedValue(new Response(JSON.stringify([{
    id: 21,
    checkInDate: "2027-01-12",
    checkOutDate: "2027-01-14",
    totalPrice: 240,
    status: "CANCELLED",
    dateCreated: "2026-12-13T21:00:00",
    roomId: 3,
    roomNumber: "101",
    userId: 1,
    userName: "Demo Guest",
  }]), { headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchReservations);

  render(<Reservations />);

  const heading = await screen.findByRole("heading", { name: "Room 101" });
  const reservation = within(heading.parentElement);
  expect(reservation.getByText("2027-01-12")).toBeInTheDocument();
  expect(reservation.getByText("2027-01-14")).toBeInTheDocument();
  expect(reservation.getByText("240 €")).toBeInTheDocument();
  expect(reservation.getByText("CANCELLED")).toBeInTheDocument();
  expect(fetchReservations).toHaveBeenCalledWith(
    expect.stringContaining("/api/reservations/me"),
    expect.objectContaining({ headers: { Authorization: "Bearer guest-session" } })
  );
});
