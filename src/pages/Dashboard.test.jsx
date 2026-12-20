import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import Dashboard from "./Dashboard";
import { saveToken } from "../services/token";

const rooms = [
  { id: 5, hotelId: 7, roomNumber: "101", roomType: "SINGLE_BED", roomPrice: 70 },
  { id: 6, hotelId: 7, roomNumber: "102", roomType: "DOUBLE_BED", roomPrice: 120 },
];
const reservation = {
  id: 21, userName: "Demo Guest", roomNumber: "101",
  checkInDate: "2099-01-12", checkOutDate: "2099-01-14",
  totalPrice: 140, status: "CREATED",
};
const page = { content: [reservation], page: 0, size: 20, totalElements: 21, totalPages: 2, last: false };

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("loads scoped hotel data and displays actual totals from the API", async () => {
  saveToken("staff-session");
  const fetchMock = vi.fn().mockResolvedValueOnce(json(rooms)).mockResolvedValueOnce(json(page));
  vi.stubGlobal("fetch", fetchMock);
  render(<MemoryRouter><Dashboard /></MemoryRouter>);

  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Hotel ID"), { target: { value: "7" } });
  fireEvent.click(screen.getByRole("button", { name: "Load hotel" }));

  expect(await screen.findByText("Demo Guest")).toBeInTheDocument();
  const overview = screen.getByRole("region", { name: "Hotel overview" });
  expect(within(overview).getByText("21")).toBeInTheDocument();
  expect(within(overview).getAllByText("2")).toHaveLength(2);
  expect(screen.getByRole("link", { name: "+ New reservation" })).toHaveAttribute("href", "/reception?hotelId=7");
  expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringContaining("/api/staff/rooms?hotelId=7"),
    expect.objectContaining({ headers: { Authorization: "Bearer staff-session" } }));
  expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringContaining("/api/staff/hotels/7/reservations"),
    expect.objectContaining({ headers: { Authorization: "Bearer staff-session" } }));
});

test("clears the previous hotel's data when access to another hotel is denied", async () => {
  saveToken("staff-session");
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(json(rooms))
    .mockResolvedValueOnce(json(page))
    .mockResolvedValueOnce(json({}, 403))
    .mockResolvedValueOnce(json({}, 403));
  vi.stubGlobal("fetch", fetchMock);
  render(<MemoryRouter initialEntries={["/?hotelId=7"]}><Dashboard /></MemoryRouter>);

  expect(await screen.findByText("Demo Guest")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Hotel ID"), { target: { value: "8" } });
  fireEvent.click(screen.getByRole("button", { name: "Load hotel" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("You do not have staff access");
  expect(screen.queryByText("Demo Guest")).not.toBeInTheDocument();
});
