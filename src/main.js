import { fetchRestaurants } from './data.js';
import { applyFilters, readFilters } from './logic.js';
import { populateFilters, renderResults, showDataMessage } from './render.js';
import { loadWeather } from './weather.js';

const form = document.querySelector('#filters');
const state = { all: [], loaded: false };

function update() {
  if (!state.loaded) return;
  const filters = readFilters(Object.fromEntries(new FormData(form)));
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
// El evento reset ocurre antes de que el navegador restaure los controles.
form.addEventListener('reset', () => setTimeout(update, 0));
document.querySelector('#data-action').addEventListener('click', (event) => {
  if (event.currentTarget.dataset.action === 'empty') form.reset();
  else loadRestaurants();
});
document.querySelector('#weather-retry').addEventListener('click', loadWeather);

loadRestaurants();
loadWeather();
