# Hotel Management System — Frontend

[![CI](https://github.com/igor-trifunovic/Hotel-Management-System-Frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/igor-trifunovic/Hotel-Management-System-Frontend/actions/workflows/ci.yml)

HMS is a React application for hotel guests and reception teams. Visitors can compare rooms for a stay and book directly. Staff can check availability, create reservations for existing guests and manage room inventory for their assigned hotel.

Both workflows use the same [Spring Boot API and PostgreSQL database](https://github.com/igor-trifunovic/Hotel-Management-System-Backend). The API checks availability again when a guest or receptionist submits a booking.

[Guest booking](#guest-booking) · [Staff workspace](#staff-workspace) · [Run locally](#run-locally) · [Tests](#tests-and-build)

## Guest booking

1. Open `/` or `/booking`. Choose a hotel, check-in date and check-out date. **Find a room** opens the selected hotel with the dates in the URL.
2. Compare the available offers. Rooms with the same `roomType` and nightly price share a card. Each card shows the number of available rooms, the nightly rate and the total for the stay.
3. Sign in to reserve. The application sends a physical `roomId` and the dates to the booking API. If another guest booked that room first, the API returns `409 Conflict` and the page refreshes availability before the guest retries.
4. Open `/reservations` to view your bookings. The reservations page displays the room, stay dates, total and status.

**Example:** if rooms 101 and 102 both have type `DOUBLE_BED` and cost €120 per night, the guest sees one offer with two rooms available. A three-night stay costs €360. Booking the offer reserves one room. A third double room at €145 appears as a separate offer.

### Public routes

| Route | Purpose |
| --- | --- |
| `/` and `/booking` | Public homepage with hotel selection, property photos and stay dates |
| `/search` | Search results by hotel name or location and dates |
| `/hotels/:hotelId` | Property details and room offers. Without dates the page shows room types and prompts for dates. |
| `/login` and `/register` | Guest sign-in and account creation |
| `/forgot-password` and `/reset-password` | Request an email link and set a new password |
| `/reservations` | Signed-in guest's reservation history |

For example, open `/hotels/7?checkIn=2030-07-10&checkOut=2030-07-13` with a valid hotel ID and future dates. **Change dates** returns to the homepage with the selected hotel and dates filled in.

## Staff workspace

Sign in at `/staff/login` and enter the ID of an assigned hotel. Staff links carry the hotel ID between screens. The API checks membership on each staff operation, including requests from platform administrators.

| Route | What staff can do |
| --- | --- |
| `/staff` | See room count, distinct legacy room types, non-cancelled reservation count and a five-booking preview. |
| `/reception` | Check dates, select an available room and book it for an existing guest by guest ID. |
| `/reception/reservations` | Page through bookings, view guest and room details, and confirm cancellation. |
| `/rooms` | View room numbers, types and nightly prices, and add rooms to the selected hotel. |

The dashboard counts non-cancelled bookings across dates. Use the availability search to check a particular stay. Reception removes a conflicting room from its current results, so run the check again to see fresh availability.

### Room configuration and the V8 backend

The backend now stores hotel-specific categories, occupancy limits, bed types and bed quantities. Staff can replace a room's bed layout through the [bed configuration API](https://github.com/igor-trifunovic/Hotel-Management-System-Backend#replace-the-beds-in-a-room). Editing beds is currently an API-only operation.

The inventory form still accepts `SINGLE_BED` or `DOUBLE_BED` and a nightly price. The guest website groups offers by these legacy values and the exact nightly price. The guest search currently accepts hotel and dates. Adult and child counts, bed layouts and custom categories are the next steps for the booking UI.

## Run locally

Use Node.js 24 to match [the CI workflow](.github/workflows/ci.yml). Start the [backend](https://github.com/igor-trifunovic/Hotel-Management-System-Backend#local-setup) and run these commands from the frontend root:

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. The API defaults to `http://localhost:8080`. For a different backend port, create `.env.local` in the frontend root and restart Vite:

```dotenv
VITE_API_URL=http://localhost:8081
```

Use the server origin without a trailing slash. The service modules already include `/api`. Values prefixed with `VITE_` are visible to the browser. Keep passwords, JWT signing keys and mail credentials on the server.

If port 3000 is occupied, use `npm run dev -- --port 3001 --strictPort` and set both `app.cors.allowed.origins` and `app.frontend.url` to `http://localhost:3001` in the backend configuration. Restart the backend so the browser origin and password-reset links match.

### Try both workflows locally

- **Guest:** use a hotel with an existing room, sign in, choose future dates and reserve. Check the result in My Reservations.
- **Reception:** use an account linked to that hotel in `hotel_staff`. Open the reservation list for the same hotel. Find the booking, cancel it and repeat the guest availability search for those dates.
- **Access check:** request another hotel where the account has no membership. The staff request should return `403`. The backend README explains how to set up [local accounts and staff access](https://github.com/igor-trifunovic/Hotel-Management-System-Backend#local-accounts-and-staff-access).

## How the client talks to the API

[App.jsx](src/App.jsx) separates public navigation from protected hotel operations. The project uses React 19, React Router 7, Vite 8, CSS and a mix of JavaScript and TypeScript.

| Module | Responsibility |
| --- | --- |
| [token.ts](src/services/token.ts) | Save, read and remove the JWT in local storage. |
| [api.ts](src/services/api.ts) | Set request headers, attach the bearer token for authenticated calls, handle errors and forward abort signals. A 401 clears the token and emits `auth:unauthorized`. |
| [HotelService.js](src/services/HotelService.js) | Load hotels, suggestions, search results, inventory and availability. |
| [HotelDetails.jsx](src/pages/HotelDetails.jsx) | Group room offers, compute the displayed total and refresh after a booking or conflict. |
| [ReservationService.js](src/services/ReservationService.js) | Send a guest booking and retrieve the user's reservations. |
| [StaffRoomService.ts](src/services/StaffRoomService.ts) | Read and create inventory for a hotel. |
| [ReceptionService.ts](src/services/ReceptionService.ts) | Check staff access, request availability and manage reception bookings. |

**API field names matter.** The inventory response uses `id` and `roomPrice`. Date-specific availability uses `roomId` and `price`. Availability receives `checkIn` and `checkOut` as query parameters. The reservation body uses `checkInDate` and `checkOutDate`.

```json
{
  "roomId": 15,
  "checkInDate": "2030-07-10",
  "checkOutDate": "2030-07-13"
}
```

The server calculates the final price. Reception adds `guestId` to this payload and sends it to the hotel-scoped reservations endpoint. See the [backend REST reference](https://github.com/igor-trifunovic/Hotel-Management-System-Backend#rest-endpoints) for methods and permissions.

## Tests and build

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite with hot reload. |
| `npm run lint` / `npm run lint:fix` | Run ESLint or apply automatic fixes. |
| `npm run typecheck` | Check TypeScript without generating output. |
| `npm run test:run` | Run Vitest once, as in CI. |
| `npm test` | Run tests in watch mode. |
| `npm run build` | Build the production bundle in `dist/`. |
| `npm run preview` | Serve the built bundle locally. |

The test suite uses React Testing Library and jsdom. It covers public and protected routes, offer grouping and booking conflicts, reservation history, staff inventory, the dashboard and reception workflows. To focus on guest offers, run `npm run test:run -- src/pages/HotelDetails.test.jsx`.

## Roadmap

The next booking screen should show occupancy limits and bed layouts alongside hotel-defined categories. Planned staff features include a bed editor, arrivals and departures, a room calendar and housekeeping tasks. Rate plans, guest folios, payments and reporting are later milestones.
