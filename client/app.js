const API_BASE_URL = "http://localhost:3000";
const POLL_INTERVAL_MS = 15000;

const serverStatusEl = document.getElementById("server-status");
const serialStatusEl = document.getElementById("serial-status");
const lastUpdateEl = document.getElementById("last-update");
const nextRefreshEl = document.getElementById("next-refresh");
const sensorGridEl = document.getElementById("sensor-grid");
const sensorDataEl = document.getElementById("sensor-data");
const refreshBtn = document.getElementById("refresh-btn");

let countdownSeconds = POLL_INTERVAL_MS / 1000;

function setBadge(el, text, type) {
  el.textContent = text;
  el.classList.remove("ok", "warn", "error");
  el.classList.add(type);
}

function formatDate(isoDate) {
  if (!isoDate) {
    return "No data yet";
  }

  const value = new Date(isoDate);
  if (Number.isNaN(value.getTime())) {
    return "Invalid date";
  }

  return value.toLocaleString();
}

async function fetchJson(path) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}) for ${path}`);
  }
  return response.json();
}

function renderSensorData(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    sensorGridEl.innerHTML = '<p class="empty-state">No sensor payload</p>';
    sensorDataEl.textContent = "No sensor payload";
    return;
  }

  const entries = Object.entries(payload);
  if (entries.length === 0) {
    sensorGridEl.innerHTML = '<p class="empty-state">No sensor metrics available</p>';
  } else {
    const cards = entries
      .map(([key, value]) => {
        const formattedValue =
          typeof value === "number" ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(value);

        return `
          <article class="metric-card">
            <p class="metric-key">${key}</p>
            <p class="metric-value">${formattedValue}</p>
          </article>
        `;
      })
      .join("");

    sensorGridEl.innerHTML = cards;
  }

  sensorDataEl.textContent = JSON.stringify(payload, null, 2);
}

async function updateDashboard() {
  try {
    const health = await fetchJson("/health");
    setBadge(serverStatusEl, "Online", "ok");

    if (health.serialConnected) {
      setBadge(serialStatusEl, "Connected", "ok");
    } else if (health.serialError) {
      setBadge(serialStatusEl, `Disconnected: ${health.serialError}`, "error");
    } else {
      setBadge(serialStatusEl, "Disconnected", "warn");
    }

    const sensor = await fetchJson("/sensor");
    const meta = sensor.meta || {};
    lastUpdateEl.textContent = formatDate(meta.lastUpdate || health.lastUpdate);

    if (meta.stale) {
      setBadge(serialStatusEl, "Connected, but data is stale", "warn");
    }

    renderSensorData(sensor.data);
  } catch (error) {
    setBadge(serverStatusEl, "Offline", "error");
    setBadge(serialStatusEl, "Unknown", "warn");
    sensorGridEl.innerHTML = '<p class="empty-state">Waiting for backend connection...</p>';
    sensorDataEl.textContent = `Unable to fetch data.\n${error.message}`;
  } finally {
    countdownSeconds = POLL_INTERVAL_MS / 1000;
  }
}

function startCountdown() {
  nextRefreshEl.textContent = `${countdownSeconds}s`;
  setInterval(() => {
    countdownSeconds = Math.max(0, countdownSeconds - 1);
    nextRefreshEl.textContent = `${countdownSeconds}s`;
  }, 1000);
}

refreshBtn.addEventListener("click", updateDashboard);

updateDashboard();
setInterval(updateDashboard, POLL_INTERVAL_MS);
startCountdown();
