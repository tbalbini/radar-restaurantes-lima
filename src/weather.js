export const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-12.05&longitude=-77.04&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&timezone=America/Lima';

export function describeWeather(code) {
  if (code === 0) return ['☀', 'Despejado'];
  if ([1, 2].includes(code)) return ['◔', 'Parcialmente nublado'];
  if (code === 3) return ['☁', 'Nublado'];
  if ([45, 48].includes(code)) return ['≋', 'Con neblina'];
  if ([51, 53, 55, 56, 57].includes(code)) return ['☂', 'Llovizna'];
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ['☂', 'Lluvia'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['❄', 'Nieve'];
  if ([95, 96, 99].includes(code)) return ['ϟ', 'Tormenta'];
  return ['◌', 'Condición no disponible'];
}

export async function loadWeather() {
  const panel = document.querySelector('.weather');
  const status = document.querySelector('#weather-status');
  const current = document.querySelector('#weather-current');
  const retry = document.querySelector('#weather-retry');
  panel.setAttribute('aria-busy', 'true');
  status.textContent = 'Consultando el cielo de Lima…';
  status.hidden = false;
  current.hidden = true;
  retry.hidden = true;
  retry.disabled = true;
  try {
    const response = await fetch(WEATHER_URL, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Clima: HTTP ${response.status}`);
    const data = await response.json();
    if (!Number.isFinite(data.current?.temperature_2m) || !Number.isInteger(data.current?.weather_code) ||
      !Number.isFinite(data.current?.relative_humidity_2m) || data.current.relative_humidity_2m < 0 || data.current.relative_humidity_2m > 100 ||
      !Number.isFinite(data.current?.precipitation) || data.current.precipitation < 0 ||
      typeof data.current?.time !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.current.time)) {
      throw new Error('Respuesta de clima inválida.');
    }
    const [icon, description] = describeWeather(data.current.weather_code);
    document.querySelector('#weather-icon').textContent = icon;
    document.querySelector('#weather-temperature').textContent = `${Math.round(data.current.temperature_2m)}°C`;
    document.querySelector('#weather-description').textContent = description;
    const wet = data.current.precipitation > 0 || [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(data.current.weather_code);
    document.querySelector('#weather-context').textContent = wet
      ? 'Con garúa o lluvia podría aumentar la demanda de delivery.'
      : `Humedad ${data.current.relative_humidity_2m}% · sin precipitación`;
    document.querySelector('#weather-updated').textContent = `Observación: ${data.current.time.slice(8, 10)}/${data.current.time.slice(5, 7)} · ${data.current.time.slice(11)} h · Lima`;
    status.textContent = `Clima de Lima: ${Math.round(data.current.temperature_2m)} grados, ${description.toLocaleLowerCase('es')}.`;
    status.classList.add('sr-only');
    current.hidden = false;
  } catch {
    status.classList.remove('sr-only');
    status.textContent = 'El clima no está disponible. Puedes seguir explorando los restaurantes.';
    retry.hidden = false;
  } finally {
    panel.setAttribute('aria-busy', 'false');
    retry.disabled = false;
  }
}
