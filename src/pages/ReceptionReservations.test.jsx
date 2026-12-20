import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import ReceptionReservations from "./ReceptionReservations";
import { saveToken } from "../services/token";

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
  render(<MemoryRouter><ReceptionReservations /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Hotel ID"), { target: { value: "7" } });
  return request;
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("shows the requested hotel's reservations and loads the next page", async () => {
  const request = setup();
  const booking = {
    id: 21, userName: "Demo Guest", roomNumber: "101",
    checkInDate: "2027-01-12", checkOutDate: "2027-01-14",
    totalPrice: 240, status: "CREATED",
  };
  request.mockResolvedValueOnce(response({
    content: [booking], page: 0, size: 20, totalElements: 21, totalPages: 2, last: false,
  })).mockResolvedValueOnce(response({
    content: [{ ...booking, id: 11, status: "CONFIRMED" }],
    page: 1, size: 20, totalElements: 21, totalPages: 2, last: true,
  }));

  fireEvent.click(screen.getByRole("button", { name: "Load reservations" }));
  expect(await screen.findByRole("heading", { name: "Reservation #21" })).toBeInTheDocument();
  expect(screen.getByText("Guest: Demo Guest")).toBeInTheDocument();
  expect(screen.getByText("Status: CREATED")).toBeInTheDocument();
  expect(request).toHaveBeenNthCalledWith(
    1, expect.stringContaining("/api/staff/hotels/7/reservations?page=0&size=20"),
    expect.objectContaining({ headers: { Authorization: "Bearer staff-session" } })
  );

  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByRole("heading", { name: "Reservation #11" })).toBeInTheDocument();
  expect(screen.getByText("Status: CONFIRMED")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  expect(request).toHaveBeenNthCalledWith(
    2, expect.stringContaining("/api/staff/hotels/7/reservations?page=1&size=20"),
    expect.objectContaining({ method: "GET" })
  );
});

test("shows access denial and clears reservations from the previous hotel", async () => {
  const request = setup();
  request.mockResolvedValueOnce(response({
    content: [{
      id: 21, userName: "Demo Guest", roomNumber: "101",
      checkInDate: "2027-01-12", checkOutDate: "2027-01-14", totalPrice: 240, status: "CREATED",
    }],
    page: 0, size: 20, totalElements: 1, totalPages: 1, last: true,
  })).mockResolvedValueOnce(response({}, 403));

  fireEvent.click(screen.getByRole("button", { name: "Load reservations" }));
  expect(await screen.findByRole("heading", { name: "Reservation #21" })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Hotel ID"), { target: { value: "8" } });
  fireEvent.click(screen.getByRole("button", { name: "Load reservations" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("You do not have staff access to this hotel.");
  expect(screen.queryByRole("heading", { name: "Reservation #21" })).not.toBeInTheDocument();
});

async function loadActiveReservation(request) {
  request.mockResolvedValueOnce(response({
    content: [{
      id: 21, userName: "Demo Guest", roomNumber: "101",
      checkInDate: "2027-01-12", checkOutDate: "2027-01-14",
      totalPrice: 240, status: "CREATED",
    }],
    page: 0, size: 20, totalElements: 1, totalPages: 1, last: true,
  }));
  fireEvent.click(screen.getByRole("button", { name: "Load reservations" }));
  await screen.findByRole("heading", { name: "Reservation #21" });
}

test("asks for confirmation and removes the reservation only after cancellation succeeds", async () => {
  const request = setup();
  await loadActiveReservation(request);

  fireEvent.click(screen.getByRole("button", { name: "Cancel reservation #21" }));
  fireEvent.click(screen.getByRole("button", { name: "Keep reservation" }));
  expect(request).toHaveBeenCalledTimes(1);

  let finishCancellation;
  request.mockImplementationOnce(() => new Promise((resolve) => {
    finishCancellation = resolve;
  }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel reservation #21" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));

  expect(screen.getByText("Status: CREATED")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancelling…" })).toBeDisabled();
  expect(request).toHaveBeenLastCalledWith(
    expect.stringContaining("/api/staff/hotels/7/reservations/21"),
    expect.objectContaining({ method: "DELETE", headers: { Authorization: "Bearer staff-session" } })
  );

  request.mockResolvedValueOnce(response({
    content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true,
  }));
  finishCancellation(new Response(null, { status: 204 }));
  expect(await screen.findByText("No active reservations on this page.")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Reservation #21" })).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Reservation #21 cancelled.");
  expect(request).toHaveBeenLastCalledWith(
    expect.stringContaining("/api/staff/hotels/7/reservations?page=0&size=20"),
    expect.objectContaining({ method: "GET" })
  );
  expect(screen.queryByRole("button", { name: "Cancel reservation #21" })).not.toBeInTheDocument();
});

test("keeps the active status when the server rejects cancellation", async () => {
  const request = setup();
  await loadActiveReservation(request);
  request.mockResolvedValueOnce(response({}, 403));

  fireEvent.click(screen.getByRole("button", { name: "Cancel reservation #21" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You do not have staff access to cancel reservations for this hotel."
  );
  expect(screen.getByText("Status: CREATED")).toBeInTheDocument();
  expect(screen.queryByText("Status: CANCELLED")).not.toBeInTheDocument();
});

test("returns to the last available page when cancellation empties the final page", async () => {
  const request = setup();
  const booking = {
    id: 21, userName: "Demo Guest", roomNumber: "101",
    checkInDate: "2027-01-12", checkOutDate: "2027-01-14",
    totalPrice: 240, status: "CREATED",
  };
  request.mockResolvedValueOnce(response({
    content: [booking], page: 0, size: 20, totalElements: 21, totalPages: 2, last: false,
  })).mockResolvedValueOnce(response({
    content: [{ ...booking, id: 11 }], page: 1, size: 20, totalElements: 21, totalPages: 2, last: true,
  })).mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(response({
      content: [], page: 1, size: 20, totalElements: 20, totalPages: 1, last: true,
    })).mockResolvedValueOnce(response({
      content: [booking], page: 0, size: 20, totalElements: 20, totalPages: 1, last: true,
    }));

  fireEvent.click(screen.getByRole("button", { name: "Load reservations" }));
  await screen.findByRole("heading", { name: "Reservation #21" });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("heading", { name: "Reservation #11" });

  fireEvent.click(screen.getByRole("button", { name: "Cancel reservation #11" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));

  expect(await screen.findByRole("heading", { name: "Reservation #21" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Reservation #11" })).not.toBeInTheDocument();
  expect(request).toHaveBeenLastCalledWith(
    expect.stringContaining("/api/staff/hotels/7/reservations?page=0&size=20"),
    expect.objectContaining({ method: "GET" })
  );
});

test("browser back hides reservations from the previous hotel", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  saveToken("staff-session");
  function Back() {
    const navigate = useNavigate();
    return <button onClick={() => navigate(-1)}>Back</button>;
  }
  render(<MemoryRouter initialEntries={["/reception/reservations?hotelId=8"]}><Back /><ReceptionReservations /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Hotel ID"), { target: { value: "7" } });
  await loadActiveReservation(request);
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("Hotel ID")).toHaveValue(8);
  expect(screen.queryByRole("heading", { name: "Reservation #21" })).not.toBeInTheDocument();
});
