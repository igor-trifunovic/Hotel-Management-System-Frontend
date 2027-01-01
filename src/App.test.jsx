import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";
import { saveToken } from "./services/token";

const hotels = [
  { id: 1, name: "Seaside Hotel", location: "Gran Canaria", imageURL: "/images/hotel.jpg" },
  { id: 2, name: "Mountain Hotel", location: "Bavaria" },
];

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url) => new Response(
    JSON.stringify(String(url).includes("/api/hotels/1") ? hotels[0] :
      String(url).includes("/api/hotels/2") ? hotels[1] :
      String(url).includes("/api/hotels") ? { content: hotels } : []),
    { headers: { "Content-Type": "application/json" } }
  )));
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState({}, "", "/");
});

test("opens the public homepage for a signed-out visitor", async () => {
  render(<App />);
  expect(await screen.findByRole("radio", { name: "Seaside Hotel" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Check availability" })).toBeDisabled();
  expect(screen.getByLabelText("Check-in")).toBeDisabled();
  expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
  expect(screen.queryByRole("link", { name: "My Reservations" })).not.toBeInTheDocument();
});

test("directs signed-out staff to their separate sign in", async () => {
  window.history.replaceState({}, "", "/staff");
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Staff sign in" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/staff/login");
});

test("opens the dashboard for an authenticated session", async () => {
  window.history.replaceState({}, "", "/staff");
  saveToken("staff-session");
  vi.mocked(window.fetch).mockResolvedValueOnce(Response.json({ role: "RECEPTIONIST", hotelIds: [7] }));
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  const navigation = screen.getByRole("navigation", { name: "Hotel operations" });
  expect(within(navigation).queryByRole("link", { name: "Hotel management" })).toBeNull();
  expect(within(navigation).getByRole("link", { name: "Reservations" }))
    .toHaveAttribute("href", "/reception/reservations");
  expect(within(navigation).getByRole("link", { name: "Room inventory" }))
    .toHaveAttribute("href", "/rooms");
  expect(screen.getByRole("link", { name: "Public booking website" })).toHaveAttribute("href", "/");
});

test("keeps the existing public booking page accessible", async () => {
  window.history.replaceState({}, "", "/booking");
  render(<App />);
  expect(await screen.findByRole("radio", { name: "Seaside Hotel" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Register" })).toBeInTheDocument();
});

test("opens availability for the selected hotel and dates", async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole("radio", { name: "Mountain Hotel" }));
  const arrival = new Date();
  arrival.setDate(arrival.getDate() + 10);
  const departure = new Date(arrival);
  departure.setDate(departure.getDate() + 2);
  const checkIn = arrival.toISOString().slice(0, 10);
  const checkOut = departure.toISOString().slice(0, 10);
  fireEvent.change(screen.getByLabelText("Check-in"), { target: { value: checkIn } });
  fireEvent.change(screen.getByLabelText("Check-out"), { target: { value: checkOut } });
  fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
  expect(await screen.findByRole("heading", { name: "Mountain Hotel", level: 1 })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/hotels/2");
  expect(window.location.search).toBe(`?checkIn=${checkIn}&checkOut=${checkOut}`);
});

test("restores the hotel and dates when editing a stay", async () => {
  window.history.replaceState({}, "", "/?hotelId=2&checkIn=2035-02-10&checkOut=2035-02-12");
  render(<App />);
  expect(await screen.findByRole("radio", { name: "Mountain Hotel" })).toBeChecked();
  expect(screen.getByLabelText("Check-in")).toHaveValue("2035-02-10");
  expect(screen.getByLabelText("Check-out")).toHaveValue("2035-02-12");
  fireEvent.click(screen.getByRole("radio", { name: "Seaside Hotel" }));
  expect(screen.getByLabelText("Check-in")).toHaveValue("2035-02-10");
  expect(screen.getByLabelText("Check-out")).toHaveValue("2035-02-12");
});

test("does not substitute the first hotel for an unknown hotel", async () => {
  window.history.replaceState({}, "", "/?hotelId=999");
  render(<App />);
  expect(await screen.findByRole("radio", { name: "Seaside Hotel" })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Check availability" })).toBeDisabled();
});

test("links the landing page to the collection and individual hotels", async () => {
  render(<App />);
  expect(screen.getByRole("link", { name: "Discover our hotels" })).toHaveAttribute("href", "#our-hotels");
  expect(await screen.findByRole("link", { name: "Explore Mountain Hotel" })).toHaveAttribute("href", "/hotels/2");
  expect(screen.getAllByRole("article")).toHaveLength(2);
});

test("denies a guest access to the staff workspace", async () => {
  window.history.replaceState({}, "", "/staff");
  saveToken("guest-session");
  vi.mocked(window.fetch).mockResolvedValueOnce(Response.json({}, { status: 403 }));
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("no staff assignment");
  expect(screen.queryByRole("navigation", { name: "Hotel operations" })).toBeNull();
});

test("shows account administration for an assigned manager", async () => {
  window.history.replaceState({}, "", "/management?hotelId=7");
  saveToken("manager-session");
  vi.mocked(window.fetch)
    .mockResolvedValueOnce(Response.json({ role: "MANAGER", hotelIds: [7] }))
    .mockResolvedValueOnce(Response.json([
      { id: 1, name: "Self", email: "self@example.com", role: "MANAGER", disabled: false, editable: false },
      { id: 2, name: "Desk", email: "desk@example.com", role: "RECEPTIONIST", disabled: false, editable: true },
    ]))
    .mockResolvedValueOnce(Response.json({
      rooms: 10, bookedTonight: 6, arrivals: 2, departures: 3, monthlyBookingValue: 400,
    }));
  render(<App />);
  expect(await screen.findByRole("button", { name: "Edit desk@example.com" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Edit self@example.com" })).toBeNull();
  expect(screen.getByText("6 / 10")).toBeInTheDocument();
});
