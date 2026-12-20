import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";
import { saveToken } from "./services/token";

const hotels = [{ id: 1, name: "Seaside Hotel", location: "Gran Canaria", imageURL: "/images/hotel.jpg" }];

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url) => new Response(
    JSON.stringify(String(url).includes("/api/hotels/1") ? hotels[0] :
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
  expect(await screen.findByRole("heading", { name: "Seaside Hotel", level: 1 })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Find a room" })).toBeEnabled();
  expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
  expect(screen.queryByRole("link", { name: "My Reservations" })).not.toBeInTheDocument();
});

test("directs signed-out staff to their separate sign in", async () => {
  window.history.replaceState({}, "", "/staff");
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Staff sign in" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/staff/login");
});

test("opens the dashboard for an authenticated session", () => {
  window.history.replaceState({}, "", "/staff");
  saveToken("staff-session");
  render(<App />);
  expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  const navigation = screen.getByRole("navigation", { name: "Hotel operations" });
  expect(within(navigation).getByRole("link", { name: "Reservations" }))
    .toHaveAttribute("href", "/reception/reservations");
  expect(within(navigation).getByRole("link", { name: "Room inventory" }))
    .toHaveAttribute("href", "/rooms");
  expect(screen.getByRole("link", { name: "Public booking website" })).toHaveAttribute("href", "/");
});

test("keeps the existing public booking page accessible", async () => {
  window.history.replaceState({}, "", "/booking");
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Seaside Hotel", level: 1 })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Register" })).toBeInTheDocument();
});

test("opens availability for the selected hotel and dates", async () => {
  render(<App />);
  await screen.findByRole("heading", { name: "Seaside Hotel", level: 1 });
  const arrival = new Date();
  arrival.setDate(arrival.getDate() + 10);
  const departure = new Date(arrival);
  departure.setDate(departure.getDate() + 2);
  const checkIn = arrival.toISOString().slice(0, 10);
  const checkOut = departure.toISOString().slice(0, 10);
  fireEvent.change(screen.getByLabelText("Check-in"), { target: { value: checkIn } });
  fireEvent.change(screen.getByLabelText("Check-out"), { target: { value: checkOut } });
  fireEvent.click(screen.getByRole("button", { name: "Find a room" }));
  expect(await screen.findByRole("heading", { name: "Seaside Hotel", level: 1 })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/hotels/1");
  expect(window.location.search).toBe(`?checkIn=${checkIn}&checkOut=${checkOut}`);
});
