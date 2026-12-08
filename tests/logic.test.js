import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { applyFilters, computeKpis, hasGoodExperience, readFilters, DEFAULT_FILTERS } from '../src/logic.js';
import { validateRestaurants, fetchRestaurants } from '../src/data.js';
import { describeWeather } from '../src/weather.js';

const payload = JSON.parse(await readFile(new URL('../public/data/restaurants.json', import.meta.url)));
const restaurants = payload.restaurants;

test('el contrato contiene 40 restaurantes válidos con IDs únicos', () => {
  assert.equal(validateRestaurants(payload).length, 40);
  assert.equal(new Set(restaurants.map((row) => row.id)).size, 40);
  assert.equal(new Set(restaurants.map((row) => row.district)).size, 8);
  assert.equal(new Set(restaurants.map((row) => row.category)).size, 8);
});

test('el dataset conserva exactamente los bytes originales del starter kit', async () => {
  const bytes = await readFile(new URL('../public/data/restaurants.json', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'c7fac0dfb07178370f9706b7d927cbb190b71ed7ad67e2fdc8c469fd48f64373');
  assert.equal(payload.currency, 'PEN');
  assert.equal(payload.generatedAt, '2026-12-01');
});

test('rechaza estructura, campos, números e IDs inválidos', () => {
  for (const invalid of [null, {}, { restaurants: null }, { restaurants: [null] }, { restaurants: [{ ...restaurants[0], rating: 6 }] },
    { restaurants: [{ ...restaurants[0], isOpen: 'true' }] }, { restaurants: [restaurants[0], restaurants[0]] },
    { restaurants: [{ ...restaurants[0], deliveryMinutes: 0 }] }, { restaurants: [{ ...restaurants[0], name: ' ' }] },
    ...[-1, null, '2.9', NaN, Infinity].map((deliveryFee) => ({ restaurants: [{ ...restaurants[0], deliveryFee }] })),
    { restaurants: [{ ...restaurants[0], id: 'rest-001' }] }]) {
    assert.throws(() => validateRestaurants(invalid));
  }
});

test('calcula los cuatro KPIs y usa null cuando no hay resultados', () => {
  assert.deepEqual(computeKpis([]), { count: 0, avgRating: null, avgDelivery: null, pctOpen: null });
  assert.deepEqual(computeKpis([
    { rating: 4, deliveryMinutes: 20, isOpen: true },
    { rating: 5, deliveryMinutes: 40, isOpen: false },
  ]), { count: 2, avgRating: 4.5, avgDelivery: 30, pctOpen: 0.5 });
});

test('combina texto sin acentos, distrito, categoría y disponibilidad', () => {
  const rows = applyFilters(restaurants, { ...DEFAULT_FILTERS, q: ' LENADOR ', district: 'Lince', category: 'Pollo a la brasa', openOnly: false });
  assert.deepEqual(rows.map((row) => row.id), ['r002']);
  assert.equal(applyFilters(restaurants, { ...DEFAULT_FILTERS, q: 'lenador', openOnly: true }).length, 0);
  assert.equal(applyFilters(restaurants, { ...DEFAULT_FILTERS, q: 'zzzzzz' }).length, 0);
});

test('todos los órdenes conservan el dataset original', () => {
  const original = structuredClone(restaurants);
  for (const sort of ['rating-desc', 'delivery-asc', 'orders-desc', 'name-asc']) {
    const rows = applyFilters(restaurants, { ...DEFAULT_FILTERS, sort });
    const compare = {
      'rating-desc': (a, b) => b.rating - a.rating,
      'delivery-asc': (a, b) => a.deliveryMinutes - b.deliveryMinutes,
      'orders-desc': (a, b) => b.orders30d - a.orders30d,
      'name-asc': (a, b) => a.name.localeCompare(b.name, 'es'),
    }[sort];
    assert.ok(rows.every((row, index) => !index || compare(rows[index - 1], row) <= 0));
    assert.deepEqual(restaurants, original);
  }
});

test('el badge respeta ambas fronteras inclusive', () => {
  assert.equal(hasGoodExperience({ rating: 4.3, deliveryMinutes: 35 }), true);
  assert.equal(hasGoodExperience({ rating: 4.2, deliveryMinutes: 35 }), false);
  assert.equal(hasGoodExperience({ rating: 4.3, deliveryMinutes: 36 }), false);
});

test('normaliza filtros y rechaza un orden desconocido', () => {
  assert.deepEqual(readFilters({ q: ' Lima ', openOnly: 'on', sort: 'invalido' }), { ...DEFAULT_FILTERS, q: 'Lima', openOnly: true });
  assert.deepEqual(readFilters({}), DEFAULT_FILTERS);
  assert.equal(readFilters({ openOnly: 'false' }).openOnly, false);
  for (const [old, current] of [['rating', 'rating-desc'], ['delivery', 'delivery-asc'], ['name', 'name-asc'], ['orders', 'orders-desc']]) {
    assert.equal(readFilters({ sort: old }).sort, current);
    assert.equal(readFilters({ sort: current }).sort, current);
  }
});

test('clasifica códigos WMO y contempla un código desconocido', () => {
  for (const [code, expected] of [[0, 'Despejado'], [2, 'Parcialmente nublado'], [3, 'Nublado'], [45, 'Con neblina'],
    [55, 'Llovizna'], [80, 'Lluvia'], [75, 'Nieve'], [95, 'Tormenta'], [999, 'Condición no disponible']]) {
    assert.equal(describeWeather(code)[1], expected);
  }
});

test('un HTTP fallido se rechaza aunque fetch resuelva', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 404 }));
  await assert.rejects(fetchRestaurants, /HTTP 404/);
});

test('un fallo de red se propaga para mostrar el reintento', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(fetchRestaurants, /Failed to fetch/);
});
