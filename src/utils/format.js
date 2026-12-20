const euroFormatter = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatEuro(amount) {
  return euroFormatter.format(amount);
}

/**
 * Today as YYYY-MM-DD in the viewer's own timezone. Deliberately not
 * toISOString(), which is UTC and can be a day off either side of midnight.
 */
export function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${now.getFullYear()}-${month}-${day}`;
}

export function countNights(checkIn, checkOut) {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);

  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;

  const nights = Math.round((end - start) / 86400000);
  return Math.max(nights, 0);
}