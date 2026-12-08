import { computeKpis, hasGoodExperience } from './logic.js';

const CATEGORY_ICONS = {
  Parrillas: '♨', Marina: '≈', Saludable: '❋', Criolla: '✺',
  Nikkei: '◈', Italiana: '✳', Hamburguesas: '☷', Chifa: '❖',
};

export function populateFilters(form, restaurants) {
  for (const key of ['district', 'category']) {
    const options = [...new Set(restaurants.map((restaurant) => restaurant[key]))].toSorted((a, b) => a.localeCompare(b, 'es'));
    const select = form.elements.namedItem(key);
    select.replaceChildren(select.options[0], ...options.map((value) => new Option(value, value)));
  }
}

export function renderResults(restaurants, total) {
  const kpis = computeKpis(restaurants);
  document.querySelector('#kpi-count').textContent = kpis.count;
  document.querySelector('#kpi-rating').textContent = kpis.averageRating?.toFixed(1) ?? '—';
  document.querySelector('#kpi-delivery').textContent = kpis.averageDelivery === null ? '—' : `${Math.round(kpis.averageDelivery)}`;
  document.querySelector('#kpi-open').textContent = kpis.openPercent === null ? '—' : `${Math.round(kpis.openPercent)}%`;
  document.querySelector('.kpis').setAttribute('aria-busy', 'false');
  document.querySelector('#results-summary').textContent = `${restaurants.length} de ${total} restaurantes · Datos ficticios`;

  const fragment = document.createDocumentFragment();
  const template = document.querySelector('#restaurant-template');
  for (const restaurant of restaurants) {
    const card = template.content.cloneNode(true);
    card.querySelector('.card-name').textContent = restaurant.name;
    card.querySelector('.card-category').textContent = restaurant.category;
    card.querySelector('.card-location').textContent = restaurant.district;
    card.querySelector('.category-art').textContent = CATEGORY_ICONS[restaurant.category] ?? '✧';
    card.querySelector('.category-art').dataset.category = restaurant.category;
    const availability = card.querySelector('.availability');
    availability.textContent = restaurant.isOpen ? 'Abierto' : 'Cerrado';
    availability.classList.toggle('is-open', restaurant.isOpen);
    card.querySelector('.card-rating').textContent = restaurant.rating.toFixed(1);
    card.querySelector('.card-delivery').textContent = `${restaurant.deliveryMin} min`;
    const price = card.querySelector('.card-price');
    price.textContent = Array(restaurant.priceLevel).fill('S/').join(' ');
    price.setAttribute('aria-label', `Nivel de precio ${restaurant.priceLevel} de 3`);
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
