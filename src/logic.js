export const DEFAULT_FILTERS = Object.freeze({ q: '', district: '', category: '', openOnly: false, sort: 'rating' });
export const SORT_OPTIONS = ['rating', 'delivery', 'name', 'orders'];

const normalize = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-PE').trim();

export function readFilters(values) {
  return {
    q: String(values.q ?? '').trim(),
    district: String(values.district ?? ''),
    category: String(values.category ?? ''),
    openOnly: values.openOnly === true || values.openOnly === 'on',
    sort: SORT_OPTIONS.includes(values.sort) ? values.sort : 'rating',
  };
}

export function applyFilters(restaurants, filters) {
  const q = normalize(filters.q);
  const comparators = {
    rating: (a, b) => b.rating - a.rating || a.deliveryMin - b.deliveryMin,
    delivery: (a, b) => a.deliveryMin - b.deliveryMin || b.rating - a.rating,
    name: (a, b) => a.name.localeCompare(b.name, 'es'),
    orders: (a, b) => b.orders30d - a.orders30d,
  };
  return restaurants.filter((restaurant) =>
    (!q || normalize(`${restaurant.name} ${restaurant.category} ${restaurant.district}`).includes(q)) &&
    (!filters.district || restaurant.district === filters.district) &&
    (!filters.category || restaurant.category === filters.category) &&
    (!filters.openOnly || restaurant.isOpen),
  ).toSorted(comparators[filters.sort] ?? comparators.rating);
}

export function computeKpis(restaurants) {
  const count = restaurants.length;
  if (!count) return { count: 0, averageRating: null, averageDelivery: null, openPercent: null };
  const totals = restaurants.reduce((sum, restaurant) => ({
    rating: sum.rating + restaurant.rating,
    delivery: sum.delivery + restaurant.deliveryMin,
    open: sum.open + Number(restaurant.isOpen),
  }), { rating: 0, delivery: 0, open: 0 });
  return {
    count,
    averageRating: totals.rating / count,
    averageDelivery: totals.delivery / count,
    openPercent: totals.open / count * 100,
  };
}

export function hasGoodExperience(restaurant) {
  return restaurant.rating >= 4.3 && restaurant.deliveryMin <= 35;
}
