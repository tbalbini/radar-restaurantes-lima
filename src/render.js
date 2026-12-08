import { computeKpis, hasGoodExperience } from './logic.js';

const CATEGORY_ICONS = {
  'Pollo a la brasa': '♨', 'Ceviche y mariscos': '≈', Saludable: '❋', 'Postres y café': '✺',
  'Sushi y nikkei': '◈', Pizza: '✳', Hamburguesas: '☷', Chifa: '❖',
};
const decimal = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('es-PE');
const percent = new Intl.NumberFormat('es-PE', { style: 'percent', maximumFractionDigits: 0 });
const pen = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

export function populateFilters(form, restaurants) {
  for (const key of ['district', 'category']) {
    const options = [...new Set(restaurants.map((restaurant) => restaurant[key]))].toSorted((a, b) => a.localeCompare(b, 'es'));
    const select = form.elements.namedItem(key);
    select.replaceChildren(select.options[0], ...options.map((value) => new Option(value, value)));
    document.querySelector(`#${key}-count`).textContent = `${options.length} ${key === 'district' ? 'distritos' : 'categorías'}`;
  }
  document.querySelector('#restaurant-count').textContent = `${restaurants.length} posibilidades`;
}

export function renderResults(restaurants, total) {
  const kpis = computeKpis(restaurants);
  document.querySelector('#kpi-count').textContent = integer.format(kpis.count);
  document.querySelector('#kpi-rating').textContent = kpis.avgRating === null ? '—' : decimal.format(kpis.avgRating);
  document.querySelector('#kpi-delivery').textContent = kpis.avgDelivery === null ? '—' : integer.format(Math.round(kpis.avgDelivery));
  document.querySelector('#kpi-open').textContent = kpis.pctOpen === null ? '—' : percent.format(kpis.pctOpen);
  document.querySelector('.kpis').setAttribute('aria-busy', 'false');
  document.querySelector('#results-summary').textContent = `${restaurants.length} de ${total} restaurantes · Datos ficticios`;

  const fragment = document.createDocumentFragment();
  const template = document.querySelector('#restaurant-template');
  for (const restaurant of restaurants) {
    const card = template.content.cloneNode(true);
    card.querySelector('.restaurant-card').dataset.id = restaurant.id;
    card.querySelector('.card-name').textContent = restaurant.name;
    card.querySelector('.card-category').textContent = restaurant.category;
    card.querySelector('.card-location').textContent = restaurant.district;
    card.querySelector('.category-art').textContent = CATEGORY_ICONS[restaurant.category] ?? '✧';
    card.querySelector('.category-art').dataset.category = restaurant.category;
    const availability = card.querySelector('.availability');
    availability.textContent = restaurant.isOpen ? 'Abierto' : 'Cerrado';
    availability.classList.toggle('is-open', restaurant.isOpen);
    card.querySelector('.card-rating').textContent = decimal.format(restaurant.rating);
    card.querySelector('.card-delivery').textContent = `${integer.format(restaurant.deliveryMinutes)} min`;
    card.querySelector('.card-fee').textContent = restaurant.deliveryFee === 0 ? 'Gratis' : pen.format(restaurant.deliveryFee);
    card.querySelector('.card-orders').textContent = integer.format(restaurant.orders30d);
    card.querySelector('.card-good').hidden = !hasGoodExperience(restaurant);
    fragment.append(card);
  }
  const grid = document.querySelector('#restaurant-grid');
  grid.replaceChildren(fragment);
  grid.setAttribute('aria-busy', 'false');
  showDataMessage(restaurants.length ? null : 'empty');
}

export function showDataMessage(status) {
  const panel = document.querySelector('#data-message');
  panel.hidden = !status;
  if (!status) return;
  const messages = {
    loading: ['Preparando tu radar', 'Estamos cargando los restaurantes de Lima.', ''],
    empty: ['Todavía hay mucho por descubrir', 'No hay restaurantes con estos filtros. Prueba otro distrito o limpia tu búsqueda.', 'Limpiar filtros'],
    error: ['No pudimos cargar los restaurantes', 'Revisa tu conexión y vuelve a intentarlo.', 'Reintentar'],
  };
  const [title, description, button] = messages[status];
  document.querySelector('#message-title').textContent = title;
  document.querySelector('#message-description').textContent = description;
  const action = document.querySelector('#data-action');
  action.textContent = button;
  action.hidden = !button;
  action.dataset.action = status;
}
