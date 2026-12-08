import { fetchRestaurants } from './data.js';
import { applyFilters, readFilters, DEFAULT_FILTERS } from './logic.js';
import { populateFilters, renderResults, showDataMessage } from './render.js';
import { loadWeather } from './weather.js';

const form = document.querySelector('#filters');
const state = { all: [], loaded: false };

function restoreFilters() {
  const filters = readFilters(Object.fromEntries(new URLSearchParams(location.search)));
  for (const [name, value] of Object.entries(filters)) {
    const control = form.elements.namedItem(name);
    if (name === 'openOnly') control.checked = value;
    else if (control instanceof HTMLSelectElement) {
      control.value = [...control.options].some((option) => option.value === value) ? value : DEFAULT_FILTERS[name];
    } else control.value = value;
  }
}

function saveFilters(filters) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(filters)) {
    url.searchParams.delete(key);
    if (value !== DEFAULT_FILTERS[key]) url.searchParams.set(key, value === true ? 'on' : value);
  }
  history.replaceState(null, '', url);
}

function update() {
  if (!state.loaded) return;
  const filters = readFilters(Object.fromEntries(new FormData(form)));
  saveFilters(filters);
  renderResults(applyFilters(state.all, filters), state.all.length);
}

async function loadRestaurants() {
  const action = document.querySelector('#data-action');
  action.disabled = true;
  state.loaded = false;
  document.querySelector('#restaurant-grid').setAttribute('aria-busy', 'true');
  document.querySelector('.kpis').setAttribute('aria-busy', 'true');
  document.querySelector('#results-summary').textContent = 'Cargando los 40 restaurantes…';
  showDataMessage('loading');
  try {
    state.all = await fetchRestaurants();
    populateFilters(form, state.all);
    restoreFilters();
    state.loaded = true;
    update();
  } catch {
    document.querySelector('#restaurant-grid').setAttribute('aria-busy', 'false');
    document.querySelector('.kpis').setAttribute('aria-busy', 'false');
    document.querySelector('#results-summary').textContent = 'Restaurantes no disponibles';
    showDataMessage('error');
  } finally {
    action.disabled = false;
  }
}

form.addEventListener('input', update);
form.addEventListener('change', update);
form.addEventListener('submit', (event) => event.preventDefault());
// Un control asociado por form="filters" no es descendiente del formulario.
form.elements.namedItem('sort').addEventListener('change', update);
window.addEventListener('popstate', () => { if (state.loaded) { restoreFilters(); update(); } });
// El evento reset ocurre antes de que el navegador restaure los controles.
form.addEventListener('reset', () => setTimeout(update, 0));
document.querySelector('#data-action').addEventListener('click', (event) => {
  if (event.currentTarget.dataset.action === 'empty') form.reset();
  else loadRestaurants();
});
document.querySelector('#weather-retry').addEventListener('click', loadWeather);

loadRestaurants();
loadWeather();
