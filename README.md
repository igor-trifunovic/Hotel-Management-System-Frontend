# Hotel Management System — Frontend

[![CI](https://github.com/igor-trifunovic/Hotel-Management-System-Frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/igor-trifunovic/Hotel-Management-System-Frontend/actions/workflows/ci.yml)

Hotel Management System (HMS) is a hospitality software project designed for small and medium-sized hotels. It connects a public guest booking website with an internal hotel operations portal through a shared backend and database.

The project is developed incrementally as a professional software engineering portfolio and a foundation for a potential multi-tenant SaaS product.

## Product vision

| Area | Target workflows |
|---|---|
| Guest booking | Hotel discovery, availability by room type and occupancy, rate plans, offers, checkout, reservation management and online check-in |
| Front desk | Daily arrivals and departures, in-house guests, room calendar, reservations, check-in/check-out and guest folios |
| Housekeeping | Prioritized cleaning tasks, room readiness and maintenance reporting on mobile devices |
| Management | Seasonal pricing, promotions, occupancy and revenue reporting, staff administration and audit history |

## Architecture direction

The target architecture is a modular monolith with clear domain boundaries and hotel-scoped access. The guest website and staff portal share the same Spring Boot API and PostgreSQL database. The model will evolve toward multi-tenant isolation, with further infrastructure introduced as operational needs arise.

> Backend: [Hotel-Management-System-Backend](https://github.com/igor-trifunovic/Hotel-Management-System-Backend)

## Hotel operations workspace

The default route (`/`) opens the public hotel booking website with property imagery, hotel selection and date-based availability search. The staff workspace is available at `/staff` after authentication. Use
**Staff sign in** with an account assigned to a hotel.

- **Dashboard** (`/staff`) loads room inventory and active reservation counts from the backend for the selected hotel ID.
- **New reservation** (`/reception`) checks availability and books a room for an existing guest.
- **Reservations** (`/reception/reservations`) lists and cancels bookings for the assigned hotel.
- **Room inventory** (`/rooms`) shows room numbers, types and nightly prices, and supports adding rooms.

The hotel ID is carried in the workspace links. The backend checks hotel membership on every protected request. The guest homepage allows visitors to select a hotel and check room availability for their stay dates. `/booking` remains an alias. Guest sign-in is at `/login`, and staff sign-in is at `/staff/login`.

## Guest room selection

For a selected hotel and stay date range, the public booking page groups available rooms by the existing room type and exact nightly price. It displays the number of available rooms and the total stay price. A selected offer reserves one physical room through the existing reservation API. If another guest books that room first, the application refreshes availability before the guest can retry.

Custom room categories, occupancy limits and rate plans are planned domain model extensions.

## Reception workflow

Sign in with an account assigned to the hotel and open **Reception**. Enter the
hotel ID and stay dates, select an available room, then enter an existing guest
ID and book the room. A booking conflict removes the affected room from the
current results. Run the availability check again to refresh the list.

Open **Hotel reservations** from Reception to view a hotel's bookings, including
the guest, room, dates, total and status. Enter the hotel ID to load its list,
then use **Previous** and **Next** to change pages.

This workflow uses the staff inventory and booking endpoints from HMS-04 through
HMS-11. An account's hotel assignments are managed in the backend.

## Features

- **Hotel search** — by hotel name or city, with debounced autocomplete suggestions
- **Date-aware availability** — date-specific room offers come from the availability API.
- **Result cards** — nightly price, nights and trip total, and an availability badge
  that warns when only a few rooms are left
- **Reservations** — signed-in users can book a room and review their bookings
- **Authentication** — registration, login, and a complete password-reset flow
  (request link → set new password), using a JWT held client-side
- **Protected routes** — `/reservations` redirects to login without a token

## Tech stack

| Area | Choice |
|---|---|
| UI | React 19 |
| Routing | React Router 7 |
| Build | Vite 8 |
| Tests | Vitest + React Testing Library (jsdom) |
| Linting | ESLint 9 (flat config) |
| Styling | Plain CSS |
| Backend | Spring Boot REST API (separate repository) |

## Architecture

Every HTTP call goes through one wrapper, so response checking, auth headers and
request cancellation live in a single place instead of being repeated per component:

```
token.ts → api.ts → AuthService · HotelService · ReservationService · ReceptionService → components
```

- **`token.ts`** — the only module that touches the stored JWT
- **`api.ts`** — `apiFetch()`: attaches the bearer token when a call needs auth,
  throws a typed `ApiError` carrying the status and the server's message on non-2xx,
  clears the token and emits `auth:unauthorized` on a 401, and forwards an
  `AbortSignal` so effects can cancel in-flight requests
- **`*Service.js` and `*Service.ts`** — one module per domain, each a thin set of named endpoint functions

## Getting started

### Prerequisites

- Node.js `^20.19.0` or `>=22.12.0` (required by Vite 8)
- The backend API running and reachable (defaults to `http://localhost:8080`)

### Install and run

```bash
npm install
npm run dev
```

The dev server serves on <http://localhost:3000>. The port is pinned in
`vite.config.js` rather than using Vite's default 5173, so that the backend's CORS
configuration does not need to change.

### Configuration

The API base URL is read from `VITE_API_URL`, falling back to
`http://localhost:8080` when unset:

```bash
cp .env.example .env.local
```

Only variables prefixed `VITE_` are exposed to the client.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server with hot module replacement |
| `npm run build` | Production bundle into `dist/` |
| `npm run preview` | Serve the built bundle locally |
| `npm run lint` | Lint with ESLint |
| `npm run lint:fix` | Lint and apply autofixes |
| `npm run typecheck` | Type-check without emitting output |
| `npm test` | Vitest in watch mode |
| `npm run test:run` | Vitest once, for CI |

## API endpoints consumed

| Method | Endpoint | Auth |
|---|---|---|
| `GET` | `/api/hotels` | — |
| `GET` | `/api/hotels/{id}` | — |
| `GET` | `/api/hotels/suggestions?query=` | — |
| `GET` | `/api/search?query=&checkIn=&checkOut=` | — |
| `GET` | `/api/rooms?hotelId=` | — |
| `GET` | `/api/availability?hotelId=&checkIn=&checkOut=` | — |
| `POST` | `/api/auth/register` | — |
| `POST` | `/api/auth/login` | — |
| `POST` | `/api/auth/forgot-password` | — |
| `POST` | `/api/auth/reset-password` | — |
| `GET` | `/api/reservations/me` | Bearer |
| `POST` | `/api/reservations` | Bearer |
| `GET` | `/api/staff/rooms?hotelId=` | Staff membership |
| `POST` | `/api/staff/rooms` | Staff membership |
| `GET` / `POST` | `/api/staff/hotels/{hotelId}/reservations` | Staff membership |
| `DELETE` | `/api/staff/hotels/{hotelId}/reservations/{reservationId}` | Staff membership |

## Project structure

```
index.html           Vite entry document
vite.config.js       Build, dev server and Vitest config
eslint.config.js     Lint rules (flat config)
src/
├── main.jsx         React root
├── App.jsx          Route definitions
├── components/      Navbar, SearchForm, HotelCard
├── pages/           One component per route
├── services/        API wrapper and per-domain endpoint modules
├── utils/           Currency and date-range formatting
└── assets/          Bundled images
```

## Known limitations

- **Guest session handling.** The staff workspace redirects to staff sign-in on HTTP 401. Guest pages still need centralized session handling.
- **No 404 route.** Unmatched paths render the navbar over an empty page.
- **TypeScript migration is in progress.** The API wrapper and reception pages use TypeScript; other pages still use JSX.

## Roadmap

- Guest occupancy, room types, rates and offers.
- Front desk arrivals, departures, room calendar and stay lifecycle.
- Housekeeping, payments, folios, management reports and audit history.
