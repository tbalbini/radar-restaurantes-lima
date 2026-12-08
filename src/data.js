export function validateRestaurants(payload) {
  if (!payload || !Array.isArray(payload.restaurants)) throw new Error('El archivo no contiene una lista de restaurantes.');
  const ids = new Set();
  for (const row of payload.restaurants) {
    if (!row || typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id) ||
      !['name', 'district', 'category'].every((key) => typeof row[key] === 'string' && row[key].trim()) ||
      !Number.isFinite(row.rating) || row.rating < 0 || row.rating > 5 ||
      !Number.isFinite(row.deliveryMin) || row.deliveryMin <= 0 ||
      typeof row.isOpen !== 'boolean' || !Number.isInteger(row.priceLevel) || row.priceLevel < 1 || row.priceLevel > 3 ||
      !Number.isInteger(row.orders30d) || row.orders30d < 0) {
      throw new Error('Los datos tienen campos inválidos o identificadores duplicados.');
    }
    ids.add(row.id);
  }
  return payload.restaurants;
}

export async function fetchRestaurants() {
  const response = await fetch('data/restaurants.json', { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`No se pudieron cargar los restaurantes (HTTP ${response.status}).`);
  return validateRestaurants(await response.json());
}
