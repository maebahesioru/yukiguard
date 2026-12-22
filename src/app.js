"use strict";
/* YukiGuard front end: fetches Open-Meteo data and renders the risk index. */

const PRESETS = [
  { name: "Sapporo", country: "Japan", lat: 43.0618, lon: 141.3545 },
  { name: "Asahikawa", country: "Japan", lat: 43.7707, lon: 142.3649 },
  { name: "Aomori", country: "Japan", lat: 40.8222, lon: 140.7474 },
  { name: "Niigata", country: "Japan", lat: 37.9024, lon: 139.0539 },
  { name: "Montreal", country: "Canada", lat: 45.5019, lon: -73.5674 },
  { name: "Oslo", country: "Norway", lat: 59.9139, lon: 10.7522 },
];

const $ = (id) => document.getElementById(id);
const statusEl = $("status");

const WMO = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Icy fog", 51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle",
  56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain",
  65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow",
  73: "Snowfall", 75: "Heavy snow", 77: "Snow grains", 80: "Light showers",
  81: "Showers", 82: "Violent showers", 85: "Snow showers", 86: "Snow showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
};

function setStatus(msg, isError) {
  statusEl.textContent = msg;
  statusEl.className = "status" + (isError ? " error" : "");
}

function fmtTime(iso) {
  return iso.slice(11, 16);
}
function fmtDayTime(iso) {
  return iso.slice(5, 10) + " " + iso.slice(11, 16);
}

async function loadPlace(place) {
  setStatus(`Loading ${place.name}…`);
  document.querySelectorAll("#presets button").forEach((b) => {
    b.classList.toggle("active", b.dataset.name === place.name);
  });
  const url =
    "https://api.open-meteo.com/v1/forecast?latitude=" + place.lat +
    "&longitude=" + place.lon +
    "&hourly=temperature_2m,precipitation,snowfall,weather_code,wind_speed_10m" +
    "&current=temperature_2m,weather_code,wind_speed_10m" +
    "&forecast_days=3&timezone=auto";
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Weather service returned " + res.status);
    const data = await res.json();
    render(place, data);
    setStatus("");
  } catch (e) {
    setStatus("Could not load weather data: " + e.message, true);
  }
}

function render(place, data) {
  const H = data.hourly;
  const hours = H.time.map((t, i) => ({
    time: t,
    temp: H.temperature_2m[i],
    precip: H.precipitation[i],
    snowfall: H.snowfall[i],
    wind: H.wind_speed_10m[i],
    code: H.weather_code[i],
  }));
  const nowIso = data.current.time.slice(0, 13) + ":00";
  let nowIndex = hours.findIndex((h) => h.time >= nowIso);
  if (nowIndex < 0) nowIndex = 0;

  const analysis = YukiRisk.analyse(hours, nowIndex);

  $("dashboard").hidden = false;
  $("place-name").textContent = place.name + (place.country ? ", " + place.country : "");
  $("now-temp").textContent = Math.round(data.current.temperature_2m) + "°C";
  $("now-meta").textContent =
    (WMO[data.current.weather_code] || "—") +
    " · wind " + Math.round(data.current.wind_speed_10m) + " km/h" +
    " · local time " + fmtTime(data.current.time);

  const w = analysis.worst;
  const card = $("verdict-card");
  card.className = "card verdict " + w.level.key;
  $("verdict-score").textContent = w.overall;
  $("verdict-level").textContent = w.level.label + " risk";
  $("verdict-detail").textContent =
    "Peak at " + fmtDayTime(w.time) + " — slip " + w.slip + "/100, cold " + w.cold +
    "/100" + (w.factors.length ? " · main factor: " + w.factors[0] : "") + ".";

  const alert = $("morning-alert");
  if (analysis.morningIce) {
    alert.hidden = false;
    $("morning-alert-text").textContent =
      "Sidewalks are expected to be icy tomorrow morning around " +
      fmtTime(analysis.morningIce.time) + " (slip risk " + analysis.morningIce.slip +
      "/100). Meltwater from today will freeze overnight. Plan extra time, wear ice-grip footwear, and prefer treated main streets.";
  } else {
    alert.hidden = true;
  }

  renderChart(analysis.today);
  renderAdvice(analysis);
  renderTable(analysis.today);
}

function renderChart(today) {
  const W = 920, Hh = 220, padL = 34, padB = 22, padT = 10;
  const iw = W - padL - 8, ih = Hh - padB - padT;
  const bw = iw / today.length;
  const colors = { low: "#3ec97e", moderate: "#f2c531", high: "#f08a2e", severe: "#ef4756" };
  let s = `<svg viewBox="0 0 ${W} ${Hh}" xmlns="http://www.w3.org/2000/svg">`;
  // gridlines at 25/50/75/100
  for (const g of [25, 50, 75, 100]) {
    const y = padT + ih - (g / 100) * ih;
    s += `<line x1="${padL}" y1="${y}" x2="${W - 8}" y2="${y}" stroke="#2c4066" stroke-width="1"/>`;
    s += `<text x="${padL - 5}" y="${y + 4}" fill="#9db1d1" font-size="10" text-anchor="end">${g}</text>`;
  }
  // risk bars
  today.forEach((h, i) => {
    const bh = (h.overall / 100) * ih;
    const x = padL + i * bw + 1.5;
    s += `<rect x="${x}" y="${padT + ih - bh}" width="${bw - 3}" height="${bh}" rx="2" fill="${colors[h.level.key]}"><title>${fmtTime(h.time)} risk ${h.overall}</title></rect>`;
    if (i % 3 === 0) {
      s += `<text x="${x + bw / 2 - 1}" y="${Hh - 6}" fill="#9db1d1" font-size="10" text-anchor="middle">${fmtTime(h.time)}</text>`;
    }
  });
  // temperature line, scaled -20..+15 C
  const tMin = -20, tMax = 15;
  const pts = today.map((h, i) => {
    const x = padL + i * bw + bw / 2;
    const y = padT + ih - ((h.temp - tMin) / (tMax - tMin)) * ih;
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  s += `<polyline points="${pts}" fill="none" stroke="#ff7a93" stroke-width="2"/>`;
  const zeroY = padT + ih - ((0 - tMin) / (tMax - tMin)) * ih;
  s += `<line x1="${padL}" y1="${zeroY}" x2="${W - 8}" y2="${zeroY}" stroke="#ff7a93" stroke-width="1" stroke-dasharray="4 4" opacity="0.6"/>`;
  s += "</svg>";
  $("chart").innerHTML = s;
}

function renderAdvice(analysis) {
  const ul = $("advice");
  ul.innerHTML = "";
  YukiRisk.advice(analysis).forEach((text) => {
    const li = document.createElement("li");
    li.textContent = text;
    ul.appendChild(li);
  });
}

function renderTable(today) {
  const tbody = document.querySelector("#hourly-table tbody");
  tbody.innerHTML = "";
  today.forEach((h) => {
    const tr = document.createElement("tr");
    tr.dataset.level = h.level.key;
    const cells = [
      fmtDayTime(h.time),
      h.temp.toFixed(1) + "°C",
      h.windChill.toFixed(1) + "°C",
      h.slip,
      h.cold,
      h.overall,
    ];
    cells.forEach((c, idx) => {
      const td = document.createElement("td");
      if (idx === 5) td.className = "score";
      td.textContent = c;
      tr.appendChild(td);
    });
    const td = document.createElement("td");
    td.className = "factors";
    td.textContent = (h.factors.join(", ") || "—") + (h.blowingSnow ? ", blowing snow" : "");
    tr.appendChild(td);
    tbody.appendChild(tr);
  });
}

/* ---------- location search ---------- */
$("search-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const q = $("search-input").value.trim();
  if (!q) return;
  setStatus("Searching…");
  try {
    const res = await fetch(
      "https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=" +
        encodeURIComponent(q)
    );
    const data = await res.json();
    const list = $("search-results");
    list.innerHTML = "";
    if (!data.results || data.results.length === 0) {
      setStatus("No places found for “" + q + "”.", true);
      return;
    }
    setStatus("");
    data.results.forEach((r) => {
      const li = document.createElement("li");
      li.textContent = [r.name, r.admin1, r.country].filter(Boolean).join(", ");
      li.addEventListener("click", () => {
        list.innerHTML = "";
        loadPlace({ name: r.name, country: r.country, lat: r.latitude, lon: r.longitude });
      });
      list.appendChild(li);
    });
  } catch (e) {
    setStatus("Search failed: " + e.message, true);
  }
});

/* ---------- presets ---------- */
const presetsEl = $("presets");
PRESETS.forEach((p) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = p.name;
  b.dataset.name = p.name;
  b.addEventListener("click", () => loadPlace(p));
  presetsEl.appendChild(b);
});

loadPlace(PRESETS[0]);
