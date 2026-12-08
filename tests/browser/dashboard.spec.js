import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const payload = JSON.parse(await readFile(new URL('../../public/data/restaurants.json', import.meta.url)));
const weather = { current: { temperature_2m: 22.4, relative_humidity_2m: 78, precipitation: 0, weather_code: 3, time: '2026-12-07T14:00' } };

test.beforeEach(async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: weather }));
});

test('carga 40 cards con exactamente dos solicitudes de datos y sin errores JS', async ({ page }, testInfo) => {
  const requests = [], errors = [];
  page.on('request', (request) => { if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url()); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await expect(page.locator('#weather-temperature')).toHaveText('22°C');
  await expect(page.locator('#kpi-count')).toHaveText('40');
  expect(requests).toHaveLength(2);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `notas/evidencias/dashboard-${testInfo.project.name}.png` });
});

test('KPIs coinciden con conteos independientes en dos combinaciones', async ({ page }, testInfo) => {
  await page.goto('./');
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  for (const { district, openOnly } of [{ district: 'Miraflores', openOnly: true }, { district: 'Lince', openOnly: false }]) {
    await page.getByRole('combobox', { name: 'Distrito', exact: true }).selectOption(district);
    await page.getByLabel('Solo abiertos').setChecked(openOnly);
    const rows = payload.restaurants.filter((r) => r.district === district && (!openOnly || r.isOpen));
    await expect(page.locator('.restaurant-card')).toHaveCount(rows.length);
    await expect(page.locator('#kpi-count')).toHaveText(String(rows.length));
    await expect(page.locator('#kpi-rating')).toHaveText((rows.reduce((sum, r) => sum + r.rating, 0) / rows.length).toFixed(1));
    await expect(page.locator('#kpi-delivery')).toHaveText(String(Math.round(rows.reduce((sum, r) => sum + r.deliveryMinutes, 0) / rows.length)));
    await expect(page.locator('#kpi-open')).toHaveText(`${Math.round(rows.filter((r) => r.isOpen).length / rows.length * 100)}%`);
    if (district === 'Miraflores') await page.screenshot({ path: `notas/evidencias/filtro-${testInfo.project.name}.png`, fullPage: true });
  }
});

test('texto, categoría, orden, reset y URL compartida funcionan juntos', async ({ page }) => {
  await page.goto('./?district=Surco&category=Chifa&q=wok&openOnly=on&sort=delivery-asc');
  await expect(page.locator('.restaurant-card')).toHaveCount(1);
  await expect(page.locator('.card-name')).toHaveText('Wok Express Lima');
  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await expect(page).not.toHaveURL(/district=|category=|q=|openOnly=|sort=/);
  await page.getByLabel('Ordenar por').selectOption('name-asc');
  await expect(page.locator('.card-name').first()).toHaveText('Bowl Verde');
  await expect(page).toHaveURL(/sort=name-asc/);
  await page.reload();
  await expect(page.locator('.card-name').first()).toHaveText('Bowl Verde');
  await page.getByLabel('Buscar restaurante').fill('zzzzzz');
  await expect(page.locator('.restaurant-card')).toHaveCount(0);
  await expect(page.locator('#message-title')).toHaveText('Todavía hay mucho por descubrir');
  await expect(page.locator('#kpi-count')).toHaveText('0');
  await expect(page.locator('#kpi-rating')).toHaveText('—');
  await page.locator('#data-action').click();
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await page.evaluate(() => window.addEventListener('submit', (event) => { window.submissionPrevented = event.defaultPrevented; }));
  await page.getByLabel('Buscar restaurante').fill('wok');
  await page.getByLabel('Buscar restaurante').press('Enter');
  await expect.poll(() => page.evaluate(() => window.submissionPrevented)).toBe(true);
  await expect(page.locator('.card-name')).toHaveText('Wok Express Lima');
});

test('muestra envío y pedidos originales y ofrece los ocho distritos y categorías', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await expect(page.locator('#district-count')).toHaveText('8 distritos');
  await expect(page.locator('select[name="district"] option')).toHaveCount(9);
  await expect(page.locator('select[name="category"] option')).toHaveCount(9);
  const cards = await page.locator('.restaurant-card').evaluateAll((nodes) => nodes.map((card) => ({
    id: card.dataset.id, name: card.querySelector('.card-name').textContent,
    fee: card.querySelector('.card-fee').textContent, orders: card.querySelector('.card-orders').textContent,
  })));
  for (const card of cards) {
    const row = payload.restaurants.find((r) => r.id === card.id);
    expect(card.name).toBe(row.name);
    expect(card.fee).toBe(row.deliveryFee === 0 ? 'Gratis' : new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(row.deliveryFee));
    expect(card.orders).toBe(new Intl.NumberFormat('es-PE').format(row.orders30d));
  }
  await page.getByRole('combobox', { name: 'Distrito', exact: true }).selectOption('Jesús María');
  await expect(page.locator('.restaurant-card')).toHaveCount(payload.restaurants.filter((r) => r.district === 'Jesús María').length);
});

test('los enlaces con el orden anterior se migran al contrato del kit', async ({ page }) => {
  await page.goto('./?sort=name');
  await expect(page.locator('.card-name').first()).toHaveText('Bowl Verde');
  await expect(page.getByLabel('Ordenar por')).toHaveValue('name-asc');
  await expect(page).toHaveURL(/sort=name-asc/);
});

test('clima valida humedad y lluvia y muestra el contexto de demanda', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: { current: { ...weather.current, relative_humidity_2m: 101 } } }));
  await page.goto('./');
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await expect(page.getByRole('button', { name: 'Reintentar clima' })).toBeVisible();
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: { current: { ...weather.current, weather_code: 51, precipitation: 0.3 } } }));
  await page.getByRole('button', { name: 'Reintentar clima' }).click();
  await expect(page.locator('#weather-context')).toContainText('podría aumentar la demanda');
  await expect(page.locator('#weather-description')).toHaveText('Llovizna');
});

test('datos inválidos de URL se normalizan sin romper la carga', async ({ page }) => {
  await page.goto('./?district=Inventado&category=Inventada&sort=desconocido&openOnly=false');
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await expect(page).not.toHaveURL(/Inventado|Inventada|desconocido|openOnly/);
});

test('un fallo del clima no afecta restaurantes y permite reintentar', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', (route) => route.abort());
  await page.goto('./');
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await expect(page.locator('#weather-status')).toContainText('El clima no está disponible');
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: weather }));
  await page.getByRole('button', { name: 'Reintentar clima' }).click();
  await expect(page.locator('#weather-temperature')).toHaveText('22°C');
});

test('un HTTP 500 de datos muestra error y reintento recupera la lista', async ({ page }) => {
  await page.route('**/data/restaurants.json', (route) => route.fulfill({ status: 500, body: 'Error' }));
  await page.goto('./');
  await expect(page.locator('#message-title')).toHaveText('No pudimos cargar los restaurantes');
  await expect(page.locator('#weather-temperature')).toHaveText('22°C');
  await page.unroute('**/data/restaurants.json');
  await page.locator('#data-action').click();
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
});

test('se ven ambos estados de carga con respuestas demoradas', async ({ page }) => {
  let releaseData, releaseWeather;
  const dataGate = new Promise((resolve) => { releaseData = resolve; });
  const weatherGate = new Promise((resolve) => { releaseWeather = resolve; });
  await page.route('**/data/restaurants.json', async (route) => { await dataGate; await route.fulfill({ json: payload }); });
  await page.route('https://api.open-meteo.com/**', async (route) => { await weatherGate; await route.fulfill({ json: weather }); });
  await page.goto('./');
  await expect(page.locator('#message-title')).toHaveText('Preparando tu radar');
  await expect(page.locator('#weather-status')).toHaveText('Consultando el cielo de Lima…');
  releaseData(); releaseWeather();
  await expect(page.locator('.restaurant-card')).toHaveCount(40);
  await expect(page.locator('#weather-temperature')).toHaveText('22°C');
});

test('datos externos se muestran como texto y los badges obedecen los umbrales', async ({ page }) => {
  const rows = structuredClone(payload);
  rows.restaurants[0].name = '<img src=x onerror=alert(1)>';
  await page.route('**/data/restaurants.json', (route) => route.fulfill({ json: rows }));
  await page.goto('./');
  await expect(page.locator('.card-name', { hasText: '<img src=x onerror=alert(1)>' })).toHaveCount(1);
  await expect(page.locator('.card-name img')).toHaveCount(0);
  await expect(page.locator('.card-good:visible')).toHaveCount(rows.restaurants.filter((r) => r.rating >= 4.3 && r.deliveryMinutes <= 35).length);
});

test('accesibilidad automática y teclado en tema claro y oscuro', async ({ page }, testInfo) => {
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    await expect(page.locator('.restaurant-card')).toHaveCount(40);
    await expect(page.locator('#weather-temperature')).toHaveText('22°C');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
    if (colorScheme === 'dark') await page.screenshot({ path: `notas/evidencias/oscuro-${testInfo.project.name}.png` });
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar a restaurantes' })).toBeFocused();
});

test('file:// bloquea el módulo por las restricciones de origen', async ({ page }, testInfo) => {
  const errors = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(new URL('../../index.html', import.meta.url).href);
  await expect(page.locator('.restaurant-card')).toHaveCount(0);
  expect(errors.some((message) => /CORS|origin|Access to script/i.test(message))).toBe(true);
  await testInfo.attach('file-origin', { body: errors.join('\n'), contentType: 'text/plain' });
  if (testInfo.project.name === 'desktop') {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(fileURLToPath(new URL('../../notas/evidencias/file-origin.txt', import.meta.url)), errors.join('\n') + '\n');
  }
});
