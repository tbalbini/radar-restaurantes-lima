import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { applyFilters, computeKpis, hasGoodExperience, readFilters, DEFAULT_FILTERS } from '../src/logic.js';
import { validateRestaurants, fetchRestaurants } from '../src/data.js';
import { describeWeather } from '../src/weather.js';

const payload = JSON.parse(await readFile(new URL('../public/data/restaurants.json', import.meta.url)));
const restaurants = payload.restaurants;

test('el contrato contiene 40 restaurantes válidos con IDs únicos', () => {
  assert.equal(validateRestaurants(payload).length, 40);
  assert.equal(new Set(restaurants.map((row) => row.id)).size, 40);
  assert.equal(new Set(restaurants.map((row) => row.district)).size, 5);
  assert.equal(new Set(restaurants.map((row) => row.category)).size, 8);
});

test('rechaza estructura, campos, números e IDs inválidos', () => {
  for (const invalid of [null, {}, { restaurants: null }, { restaurants: [null] }, { restaurants: [{ ...restaurants[0], rating: 6 }] },
    { restaurants: [{ ...restaurants[0], isOpen: 'true' }] }, { restaurants: [restaurants[0], restaurants[0]] },
    { restaurants: [{ ...restaurants[0], deliveryMin: 0 }] }, { restaurants: [{ ...restaurants[0], name: ' ' }] }]) {
    assert.throws(() => validateRestaurants(invalid));
  }
});

test('calcula los cuatro KPIs y usa null cuando no hay resultados', () => {
  assert.deepEqual(computeKpis([]), { count: 0, averageRating: null, averageDelivery: null, openPercent: null });
  assert.deepEqual(computeKpis([
    { rating: 4, deliveryMin: 20, isOpen: true },
    { rating: 5, deliveryMin: 40, isOpen: false },
  ]), { count: 2, averageRating: 4.5, averageDelivery: 30, openPercent: 50 });
});

test('combina texto sin acentos, distrito, categoría y disponibilidad', () => {
  const rows = applyFilters(restaurants, { ...DEFAULT_FILTERS, q: ' SAZON ', district: 'Surco', category: 'Criolla', openOnly: true });
  assert.deepEqual(rows.map((row) => row.id), ['rest-004']);
  assert.equal(applyFilters(restaurants, { ...DEFAULT_FILTERS, q: 'zzzzzz' }).length, 0);
});

test('todos los órdenes conservan el dataset original', () => {
  const original = structuredClone(restaurants);
  for (const sort of ['rating', 'delivery', 'orders', 'name']) {
    const rows = applyFilters(restaurants, { ...DEFAULT_FILTERS, sort });
    const compare = {
      rating: (a, b) => b.rating - a.rating,
      delivery: (a, b) => a.deliveryMin - b.deliveryMin,
      orders: (a, b) => b.orders30d - a.orders30d,
      name: (a, b) => a.name.localeCompare(b.name, 'es'),
    }[sort];
    assert.ok(rows.every((row, index) => !index || compare(rows[index - 1], row) <= 0));
    assert.deepEqual(restaurants, original);
  }
});

test('el badge respeta ambas fronteras inclusive', () => {
  assert.equal(hasGoodExperience({ rating: 4.3, deliveryMin: 35 }), true);
  assert.equal(hasGoodExperience({ rating: 4.2, deliveryMin: 35 }), false);
  assert.equal(hasGoodExperience({ rating: 4.3, deliveryMin: 36 }), false);
});

test('normaliza filtros y rechaza un orden desconocido', () => {
  assert.deepEqual(readFilters({ q: ' Lima ', openOnly: 'on', sort: 'invalido' }), { ...DEFAULT_FILTERS, q: 'Lima', openOnly: true });
  assert.deepEqual(readFilters({}), DEFAULT_FILTERS);
  assert.equal(readFilters({ openOnly: 'false' }).openOnly, false);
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
