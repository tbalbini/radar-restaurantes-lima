export const DEFAULT_FILTERS = Object.freeze({ q: '', district: '', category: '', openOnly: false, sort: 'rating-desc' });
export const SORT_OPTIONS = ['rating-desc', 'delivery-asc', 'name-asc', 'orders-desc'];

const normalize = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-PE').trim();

export function readFilters(values) {
  // Conserva enlaces compartidos antes de incorporar el starter kit.
  const sort = ({ rating: 'rating-desc', delivery: 'delivery-asc', name: 'name-asc', orders: 'orders-desc' })[values.sort] ?? values.sort;
  return {
    q: String(values.q ?? '').trim(),
    district: String(values.district ?? ''),
    category: String(values.category ?? ''),
    openOnly: values.openOnly === true || values.openOnly === 'on',
    sort: SORT_OPTIONS.includes(sort) ? sort : DEFAULT_FILTERS.sort,
  };
}

export function applyFilters(restaurants, filters) {
  const q = normalize(filters.q);
  const comparators = {
    'rating-desc': (a, b) => b.rating - a.rating,
    'delivery-asc': (a, b) => a.deliveryMinutes - b.deliveryMinutes,
    'name-asc': (a, b) => a.name.localeCompare(b.name, 'es'),
    'orders-desc': (a, b) => b.orders30d - a.orders30d,
  };
  return restaurants.filter((restaurant) =>
    (!q || normalize(`${restaurant.name} ${restaurant.category} ${restaurant.district}`).includes(q)) &&
    (!filters.district || restaurant.district === filters.district) &&
    (!filters.category || restaurant.category === filters.category) &&
    (!filters.openOnly || restaurant.isOpen),
  ).toSorted(comparators[filters.sort] ?? comparators['rating-desc']);
}

export function computeKpis(restaurants) {
  const count = restaurants.length;
  if (!count) return { count: 0, avgRating: null, avgDelivery: null, pctOpen: null };
  const totals = restaurants.reduce((sum, restaurant) => ({
    rating: sum.rating + restaurant.rating,
    delivery: sum.delivery + restaurant.deliveryMinutes,
    open: sum.open + Number(restaurant.isOpen),
  }), { rating: 0, delivery: 0, open: 0 });
  return {
    count,
    avgRating: totals.rating / count,
    avgDelivery: totals.delivery / count,
    pctOpen: totals.open / count,
  };
}

export function hasGoodExperience(restaurant) {
  return restaurant.rating >= 4.3 && restaurant.deliveryMinutes <= 35;
}
