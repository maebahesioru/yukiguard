# YukiGuard — Snow & Ice Hazard Index for Pedestrians

**Know before you walk.** YukiGuard turns a live weather forecast into an
hour-by-hour **slip, ice and cold risk index (0–100)** for people walking in
snowy cities — and warns you about **tomorrow morning's black ice** before
you go to sleep.

🔗 **Live demo:** https://maebahesioru.github.io/yukiguard/
📦 **Track:** Healthcare & Environmental (GenHacks 2026)

## The problem

In snowy regions, winter pedestrian falls are a serious, under-served safety
problem. In Sapporo, Japan — a city of 2 million with roughly 5 metres of
snow per season — ambulances transport large numbers of people every winter
after falls on icy sidewalks, and older residents are injured the most.
The dangerous hours are not the snowy ones. They are the hours **after a
thaw**: a mild afternoon melts snow into water, temperatures drop at night,
and by the morning commute the sidewalk is coated in black ice that looks
like a harmless wet patch.

General weather apps show temperature and snowfall. None of them answer the
question a pedestrian actually has: *"How slippery will it be when I walk to
the station tomorrow at 7 am?"*

## What YukiGuard does

- **Surface-state simulation.** Instead of scoring the weather directly,
  YukiGuard simulates the sidewalk: rain and snowmelt raise *surface
  wetness*, drainage lowers it slowly, and below freezing the water locks
  in as an ice layer instead of draining away.
- **Slip risk (0–100)** per hour, from frozen wet surface (black ice),
  rain falling on a cold surface, fresh snowfall, compacted snow, and the
  near-0 °C "water film on ice" band.
- **Cold risk (0–100)** from the standard Environment Canada wind-chill
  formula, mapped to frostbite-oriented bands.
- **Next-morning ice warning.** If meltwater is still on the ground in the
  evening and the air freezes overnight, YukiGuard flags tomorrow's
  05:00–09:00 commute window the night before.
- **Safest walking window** and concrete, rule-based advice (footwear,
  route choice, frostbite precautions) for the next 24 hours.
- **Any city in the world** via Open-Meteo geocoding, with one-tap presets
  for Sapporo, Asahikawa, Aomori, Niigata, Montreal and Oslo.

## How it works

```
Open-Meteo Forecast API ──► hourly temp / precip / snowfall / wind
        (free, no key)                │
                                      ▼
                          src/risk.js  (pure, tested)
                          · surface wetness simulation
                          · slip risk + cold risk per hour
                          · morning-ice prediction, advice rules
                                      │
                                      ▼
                     index.html + src/app.js (vanilla JS + SVG)
                     verdict card · 24 h chart · hourly table
```

The risk engine (`src/risk.js`) has **no dependencies** and runs in both
the browser and Node, so the exact code shipped in the app is the code
covered by the unit tests (`test/risk.test.js`), including a melt-freeze
scenario based on a real Sapporo weather pattern and wind-chill reference
values from Environment Canada.

## Run it

No build step. Either open the live demo, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

Run the tests:

```bash
node --test test/risk.test.js   # 8 tests, no dependencies
```

## Tech

- Vanilla HTML / CSS / JavaScript (no framework, no build)
- Open-Meteo Forecast & Geocoding APIs (free, keyless, CORS-enabled)
- Inline SVG chart drawn by hand
- Node's built-in test runner for the risk engine
- Hosted on GitHub Pages

## AI disclosure

This project was designed and built by a student with the help of an AI
assistant (Muse) for coding and documentation, as permitted by the
GenHacks rules; all AI tools used are listed here and on the project page.

## License

MIT — see `LICENSE`. Weather data © Open-Meteo.com (CC BY 4.0).
