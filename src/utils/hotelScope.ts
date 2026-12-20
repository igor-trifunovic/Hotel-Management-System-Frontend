export function parseHotelId(value: string | null): number | undefined {
  const hotelId = Number(value);
  return Number.isSafeInteger(hotelId) && hotelId > 0 ? hotelId : undefined;
}

export function hotelPath(path: string, hotelId?: number): string {
  return hotelId ? `${path}?hotelId=${hotelId}` : path;
}
