import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import RoomInventory from "./RoomInventory";
import { saveToken } from "../services/token";

const room = { id: 1, hotelId: 7, roomNumber: "101", roomType: "SINGLE_BED", roomPrice: 75 };
const newRoom = { id: 2, hotelId: 7, roomNumber: "102", roomType: "DOUBLE_BED", roomPrice: 120 };
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("loads assigned hotel rooms, creates a room and refreshes the inventory", async () => {
  saveToken("staff-session");
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(json([room]))
    .mockResolvedValueOnce(json(newRoom, 201))
    .mockResolvedValueOnce(json([room, newRoom]));
  vi.stubGlobal("fetch", fetchMock);
  render(<MemoryRouter initialEntries={["/rooms?hotelId=7"]}>
    <Routes>
      <Route element={<Outlet context={{ manager: true }} />}>
        <Route path="/rooms" element={<RoomInventory />} />
      </Route>
    </Routes>
  </MemoryRouter>);

  expect(await screen.findByRole("rowheader", { name: "101" })).toBeInTheDocument();
  const form = screen.getByRole("form", { name: "Add room" });
  fireEvent.change(within(form).getByLabelText("Room number"), { target: { value: "102" } });
  fireEvent.change(within(form).getByLabelText("Room type"), { target: { value: "DOUBLE_BED" } });
  fireEvent.change(within(form).getByLabelText("Nightly price (EUR)"), { target: { value: "120" } });
  fireEvent.click(within(form).getByRole("button", { name: "Add room" }));

  expect(await screen.findByRole("rowheader", { name: "102" })).toBeInTheDocument();
  expect(screen.getByText("Room 102 added.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringContaining("/api/staff/rooms"),
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ hotelId: 7, roomNumber: "102", roomType: "DOUBLE_BED", price: 120 }),
      headers: { Authorization: "Bearer staff-session", "Content-Type": "application/json" },
    }));
});

test("does not display the add-room form without hotel membership", async () => {
  saveToken("staff-session");
  const fetchMock = vi.fn().mockResolvedValueOnce(json({}, 403));
  vi.stubGlobal("fetch", fetchMock);
  render(<MemoryRouter initialEntries={["/rooms?hotelId=7"]}>
    <Routes>
      <Route element={<Outlet context={{ manager: true }} />}>
        <Route path="/rooms" element={<RoomInventory />} />
      </Route>
    </Routes>
  </MemoryRouter>);
  expect(await screen.findByRole("alert")).toHaveTextContent("You do not have staff access");
  expect(screen.queryByRole("form", { name: "Add room" })).not.toBeInTheDocument();
});
