import { afterEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import HotelDetails from "./HotelDetails";
import ToastProvider from "../components/ToastProvider";
import { saveToken } from "../services/token";

const hotel = { id: 1, name: "Seaside Hotel", location: "Gran Canaria" };
const available = [
  { roomId: 1, roomNumber: "101", roomType: "DOUBLE_BED", price: 99.50 },
  { roomId: 2, roomNumber: "102", roomType: "DOUBLE_BED", price: 99.50 },
  { roomId: 3, roomNumber: "103", roomType: "DOUBLE_BED", price: 120 },
  { roomId: 4, roomNumber: "104", roomType: "SINGLE_BED", price: 70 },
];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function setup(responses, path = "/hotels/1?checkIn=2099-01-12&checkOut=2099-01-14") {
  const request = vi.fn().mockImplementation(url => {
    if (String(url).includes("/api/hotels/1")) return Promise.resolve(json(hotel));
    return Promise.resolve(responses.shift());
  });
  vi.stubGlobal("fetch", request);
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider><Routes><Route path="/hotels/:hotelId" element={<HotelDetails />} /></Routes></ToastProvider>
    </MemoryRouter>
  );
  return request;
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("groups actual available rooms by type and nightly price", async () => {
  const request = setup([json(available)]);
  const heading = await screen.findByRole("heading", { name: "Available rooms" });
  const list = within(heading.parentElement);
  expect(await list.findAllByRole("heading", { name: "Double-bed room" })).toHaveLength(2);
  expect(list.getByRole("heading", { name: "Single-bed room" })).toBeInTheDocument();
  const offer = list.getByText("2 rooms available").closest("li");
  expect(within(offer).getByText("99,5 €")).toBeInTheDocument();
  expect(within(offer).getByText("199 € total")).toBeInTheDocument();
  expect(list.queryByText("Room 101")).not.toBeInTheDocument();
  expect(request).toHaveBeenCalledWith(
    expect.stringContaining("/api/availability?hotelId=1&checkIn=2099-01-12&checkOut=2099-01-14"),
    expect.objectContaining({ method: "GET" })
  );
  expect(request.mock.calls.some(([url]) => url.includes("/api/rooms?"))).toBe(false);
});

test("reserves a physical candidate and refreshes the matching offer", async () => {
  saveToken("guest-session");
  const request = setup([json(available), json({ id: 42 }, 201), json(available.slice(1))]);
  const offer = (await screen.findByText("2 rooms available")).closest("li");
  fireEvent.click(within(offer).getByRole("button", { name: "Reserve" }));
  expect(await screen.findByText("Room reserved. You can see it under My Reservations.")).toBeInTheDocument();
  expect(request).toHaveBeenCalledWith(expect.stringContaining("/api/reservations"),
    expect.objectContaining({ method: "POST", body: JSON.stringify({
      roomId: 1, checkInDate: "2099-01-12", checkOutDate: "2099-01-14",
    }) }));
  expect(screen.queryByText("2 rooms available")).not.toBeInTheDocument();
  expect(await screen.findAllByText("1 room available")).toHaveLength(3);
});

test("distinguishes an availability failure from a sold-out date range", async () => {
  setup([json({ message: "Failed" }, 500), json([])]);
  expect(await screen.findByText("Could not check room availability. Please try again.")).toBeInTheDocument();
  expect(screen.queryByText("No rooms available for these dates.")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No rooms available for these dates.")).toBeInTheDocument();
});

test("refreshes availability after a concurrent booking conflict", async () => {
  saveToken("guest-session");
  setup([json(available), json({ message: "Conflict" }, 409), json(available.slice(1))]);
  fireEvent.click(within((await screen.findByText("2 rooms available")).closest("li")).getByRole("button", { name: "Reserve" }));
  expect(await screen.findByText("That room was just booked. Please review the updated availability.")).toBeInTheDocument();
  expect(await screen.findAllByText("1 room available")).toHaveLength(3);
  expect(screen.queryByText("2 rooms available")).not.toBeInTheDocument();
});
