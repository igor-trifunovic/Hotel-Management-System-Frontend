import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import Reception from "./Reception";
import { saveToken } from "../services/token";

const room = { roomId: 3, roomNumber: "101", roomType: "DOUBLE_BED", price: 120 };

function response(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setup() {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  saveToken("staff-session");
  render(<MemoryRouter><Reception /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Hotel ID"), { target: { value: "7" } });
  fireEvent.change(screen.getByLabelText("Check-in"), { target: { value: "2099-04-04" } });
  fireEvent.change(screen.getByLabelText("Check-out"), { target: { value: "2099-04-06" } });
  return request;
}

async function submitBooking() {
  const roomSelect = await screen.findByLabelText("Available room");
  fireEvent.change(roomSelect, { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText("Guest ID"), { target: { value: "42" } });
  fireEvent.click(screen.getByRole("button", { name: "Book room" }));
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("checks hotel membership and books an available room for an existing guest", async () => {
  const request = setup();
  request.mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce(response([room]))
    .mockResolvedValueOnce(response({ id: 21 }, 201));
  fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
  await submitBooking();

  expect(await screen.findByRole("status")).toHaveTextContent("Reservation #21 created.");
  expect(request).toHaveBeenNthCalledWith(1, expect.stringContaining("/api/staff/rooms?hotelId=7"),
    expect.objectContaining({ headers: { Authorization: "Bearer staff-session" } }));
  expect(request).toHaveBeenNthCalledWith(2, expect.stringContaining(
    "/api/availability?hotelId=7&checkIn=2099-04-04&checkOut=2099-04-06"
  ), expect.objectContaining({ method: "GET" }));
  expect(request).toHaveBeenNthCalledWith(3, expect.stringContaining("/api/staff/hotels/7/reservations"),
    expect.objectContaining({
      method: "POST",
      headers: { Authorization: "Bearer staff-session", "Content-Type": "application/json" },
      body: JSON.stringify({ guestId: 42, roomId: 3, checkInDate: "2099-04-04", checkOutDate: "2099-04-06" }),
    }));
});

test("explains booking conflicts and removes the affected room from the results", async () => {
  const request = setup();
  request.mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce(response([room, { ...room, roomId: 4, roomNumber: "102" }]))
    .mockResolvedValueOnce(response({ message: "Room already booked." }, 409));
  fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
  await submitBooking();

  expect(await screen.findByRole("alert")).toHaveTextContent("That room was just booked");
  const options = within(screen.getByLabelText("Available room"));
  expect(options.queryByRole("option", { name: /101/ })).not.toBeInTheDocument();
  expect(options.getByRole("option", { name: /102/ })).toBeInTheDocument();
});

test("does not fetch room availability when staff access is denied", async () => {
  const request = setup();
  request.mockResolvedValueOnce(response({}, 403));
  fireEvent.click(screen.getByRole("button", { name: "Check availability" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("You do not have staff access to this hotel.");
  expect(request).toHaveBeenCalledTimes(1);
});

test("browser back hides availability for the previous hotel", async () => {
  const request = vi.fn().mockResolvedValueOnce(response([])).mockResolvedValueOnce(response([room]));
  vi.stubGlobal("fetch", request);
  saveToken("staff-session");
  function Back() {
    const navigate = useNavigate();
    return <button onClick={() => navigate(-1)}>Back</button>;
  }
  render(<MemoryRouter initialEntries={["/reception?hotelId=8"]}><Back /><Reception /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Hotel ID"), { target: { value: "7" } });
  fireEvent.change(screen.getByLabelText("Check-in"), { target: { value: "2099-04-04" } });
  fireEvent.change(screen.getByLabelText("Check-out"), { target: { value: "2099-04-06" } });
  fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
  await screen.findByLabelText("Available room");
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("Hotel ID")).toHaveValue(8);
  expect(screen.queryByLabelText("Available room")).not.toBeInTheDocument();
});
