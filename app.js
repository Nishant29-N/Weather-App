// OpenWeatherMap API configuration
const apiKey = "3117d998cbd4164888930c357268e36e";
const weatherBaseURL = "https://api.openweathermap.org/data/2.5/weather?units=metric";
const forecastBaseURL = "https://api.openweathermap.org/data/2.5/forecast?units=metric";

// DOM references
const shellEl = document.querySelector(".weather-shell");
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const locateBtn = document.getElementById("locateBtn");
const unitToggleBtn = document.getElementById("unitToggleBtn");
const statusBanner = document.getElementById("statusBanner");

const cityNameEl = document.getElementById("cityName");
const dateTimeEl = document.getElementById("dateTime");
const conditionBadgeEl = document.getElementById("conditionBadge");
const tempValueEl = document.getElementById("tempValue");
const feelsLikeEl = document.getElementById("feelsLike");
const weatherIconEl = document.getElementById("weatherIcon");
const humidityValueEl = document.getElementById("humidityValue");
const windValueEl = document.getElementById("windValue");
const pressureValueEl = document.getElementById("pressureValue");
const visibilityValueEl = document.getElementById("visibilityValue");
const forecastContainer = document.getElementById("forecast-container");

let currentUnit = "C";
let lastWeatherData = null;
let lastForecastList = [];

function showError(message) {
  statusBanner.textContent = message;
  statusBanner.classList.remove("hidden");
}

function clearError() {
  statusBanner.textContent = "";
  statusBanner.classList.add("hidden");
}

function formatTemp(celsius) {
  const val = currentUnit === "F" ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(val)}°`;
}

function formatWind(ms) {
  const kmh = ms * 3.6;
  return currentUnit === "F"
    ? `${Math.round(ms * 2.237)} mph`
    : `${Math.round(kmh)} km/h`;
}

function applyTheme(weatherMain, iconCode) {
  const isNight = iconCode?.endsWith("n");
  const main = (weatherMain || "").toLowerCase();

  let theme = "default";
  if (main.includes("thunder")) theme = "storm";
  else if (main.includes("rain") || main.includes("drizzle")) theme = "rain";
  else if (main.includes("snow")) theme = "snow";
  else if (main.includes("cloud")) theme = "clouds";
  else if (main.includes("clear")) theme = isNight ? "clear-night" : "clear-day";
  else if (main.includes("mist") || main.includes("haze") || main.includes("fog")) theme = "clouds";

  document.body.setAttribute("data-theme", theme);
}

function formatLocalTime(unixSeconds, timezoneOffsetSeconds) {
  const localMs = (unixSeconds + timezoneOffsetSeconds) * 1000;
  const date = new Date(localMs);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hrs = date.getUTCHours();
  const mins = String(date.getUTCMinutes()).padStart(2, "0");
  const ampm = hrs >= 12 ? "PM" : "AM";
  const hr12 = hrs % 12 || 12;
  return `${days[date.getUTCDay()]}, ${date.getUTCDate()} ${months[date.getUTCMonth()]} • ${hr12}:${mins} ${ampm}`;
}

function renderCurrentWeather(data) {
  lastWeatherData = data;
  const weather = data.weather[0];

  cityNameEl.textContent = `${data.name}${data.sys?.country ? `, ${data.sys.country}` : ""}`;
  dateTimeEl.textContent = formatLocalTime(data.dt, data.timezone || 0);
  conditionBadgeEl.textContent = weather.description;
  tempValueEl.textContent = formatTemp(data.main.temp);
  feelsLikeEl.textContent = formatTemp(data.main.feels_like);
  humidityValueEl.textContent = `${data.main.humidity}%`;
  windValueEl.textContent = formatWind(data.wind.speed);
  pressureValueEl.textContent = `${data.main.pressure} hPa`;
  visibilityValueEl.textContent = data.visibility
    ? `${(data.visibility / 1000).toFixed(1)} km`
    : "—";

  weatherIconEl.src = `https://openweathermap.org/img/wn/${weather.icon}@4x.png`;
  weatherIconEl.alt = weather.description;

  applyTheme(weather.main, weather.icon);
}

function renderForecast(list) {
  lastForecastList = list;
  forecastContainer.innerHTML = "";

  // Pick one midday snapshot per day (up to 5 days)
  const middayItems = list.filter((item) => item.dt_txt.includes("12:00:00")).slice(0, 5);
  const itemsToRender = middayItems.length ? middayItems : list.filter((_, i) => i % 8 === 0).slice(0, 5);

  itemsToRender.forEach((item) => {
    const date = new Date(item.dt * 1000);
    const dayLabel = date.toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
    const icon = item.weather[0].icon;
    const desc = item.weather[0].description;

    const row = document.createElement("div");
    row.className = "forecast-item";
    row.innerHTML = `
      <span class="forecast-day">${dayLabel}</span>
      <img src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="${desc}" />
      <div class="forecast-meta">
        <div class="forecast-cond">${desc}</div>
        <div class="forecast-substats">${item.main.humidity}% • ${formatWind(item.wind.speed)}</div>
      </div>
      <span class="forecast-temp">${formatTemp(item.main.temp)}</span>
    `;
    forecastContainer.appendChild(row);
  });
}

async function fetchForecast(lat, lon) {
  const url = `${forecastBaseURL}&lat=${lat}&lon=${lon}&appid=${apiKey}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Forecast unavailable");
  const data = await response.json();
  renderForecast(data.list || []);
}

async function checkWeather({ city = null, lat = null, lon = null } = {}) {
  let url = "";
  if (city) {
    url = `${weatherBaseURL}&q=${encodeURIComponent(city)}&appid=${apiKey}`;
  } else if (lat !== null && lon !== null) {
    url = `${weatherBaseURL}&lat=${lat}&lon=${lon}&appid=${apiKey}`;
  } else {
    return;
  }

  clearError();
  shellEl.classList.add("is-loading");

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Location not found. Try a valid city, town, or village name.");
    }
    const data = await response.json();
    renderCurrentWeather(data);
    await fetchForecast(data.coord.lat, data.coord.lon);
  } catch (err) {
    showError(err.message || "Failed to fetch weather data. Please try again.");
  } finally {
    shellEl.classList.remove("is-loading");
  }
}

function getUserLocation(fallbackCity = "Gurugram") {
  if (!navigator.geolocation) {
    checkWeather({ city: fallbackCity });
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      checkWeather({ lat: pos.coords.latitude, lon: pos.coords.longitude });
    },
    () => {
      checkWeather({ city: fallbackCity });
    },
    { timeout: 8000 }
  );
}

// Event Listeners
function handleSearch() {
  const city = cityInput.value.trim();
  if (!city) {
    showError("Please enter a city name.");
    return;
  }
  checkWeather({ city });
}

searchBtn.addEventListener("click", handleSearch);
cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleSearch();
});

locateBtn.addEventListener("click", () => getUserLocation("Delhi"));

unitToggleBtn.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  unitToggleBtn.textContent = `°${currentUnit}`;
  if (lastWeatherData) renderCurrentWeather(lastWeatherData);
  if (lastForecastList.length) renderForecast(lastForecastList);
});

// Load user location on start (falls back cleanly if permission is denied)
window.addEventListener("DOMContentLoaded", () => {
  getUserLocation("Delhi");
});
