# GenHacks 2026 — Devpost submission pack (ready to paste)

- **Hackathon:** GenHacks (genhacks-open.devpost.com)
- **Deadline:** December 26, 2026, 5:00 PM Eastern Time (= Dec 27, 07:00 JST)
- **Track:** Healthcare & Environmental
- **Team:** Solo — Minato Aoki (Devpost account to be added as the sole team member)

## Project name

YukiGuard

## Tagline / short description

Know before you walk: an hour-by-hour snow & ice hazard index for
pedestrians, with next-morning black-ice warnings, for any city in the world.

## Links

- **Live demo (try it out):** https://maebahesioru.github.io/yukiguard/
- **Code (public GitHub):** https://github.com/maebahesioru/yukiguard
- **Demo video (≤3 min, YouTube/Vimeo, embedding ON):** ⚠️ STILL NEEDED —
  record using `docs/DEMO_SCRIPT.md`, upload, and paste the URL here and on
  the Devpost page. The submission cannot be completed without it.

## Project story (Devpost "Inspiration / What it does / How we built it / Challenges / Accomplishments / What we learned / What's next")

### Inspiration

I live in Sapporo, Japan — a city of about two million people that gets
roughly five metres of snow a season. Every winter, large numbers of people
here are taken to hospital after falling on icy sidewalks, and older
residents are hurt the worst. The falls usually do not happen while snow is
falling. They happen after a thaw: a mild afternoon melts snow into water,
the night turns cold, and by the morning commute the sidewalk is black ice
that looks like a harmless wet patch. Weather apps show temperature and
snowfall, but nobody tells you the one thing you actually need to know:
*how slippery will it be at 7 am tomorrow?* I built YukiGuard to answer
that question.

### What it does

YukiGuard turns a live forecast into an hour-by-hour pedestrian risk index
(0–100) for the next 24 hours, for any city in the world:

- **Slip risk** — from a simulated sidewalk surface: rain and snowmelt make
  the surface wet, drainage dries it slowly, and below freezing the water
  locks in as ice instead of draining. Combined with rain-on-cold-ground,
  fresh snowfall and compacted snow.
- **Cold risk** — wind chill (Environment Canada formula) mapped to
  frostbite-oriented bands.
- **Next-morning ice warning** — if meltwater is still on the ground in the
  evening and the air freezes overnight, YukiGuard warns you the night
  before about tomorrow's 05:00–09:00 commute window.
- **Safest walking window** plus concrete advice on footwear, routes and
  frostbite precautions.

### How I built it

Vanilla HTML/CSS/JavaScript with no framework and no build step. Forecast
and geocoding data come from the free, keyless Open-Meteo APIs. The core is
`src/risk.js`, a dependency-free risk engine (surface-wetness simulation,
slip/cold scoring, morning-ice prediction, advice rules) that runs in both
the browser and Node — so the exact code in the app is covered by unit
tests (`node --test`, 8 tests, including a melt-freeze scenario modelled
on a real Sapporo weather pattern and wind-chill reference values). The
24-hour chart is hand-drawn inline SVG. Hosted on GitHub Pages.

### Challenges I ran into

Scoring raw weather values directly gave nonsense: a dry −8 °C day scored
worse than a wet −1 °C evening, when in reality the wet evening is far more
dangerous. The fix was to stop scoring the air and start simulating the
*ground* — a small state machine for surface wetness whose behaviour
(water persisting as ice below freezing instead of draining) is what makes
the melt-freeze cycle appear in the results. The first version of the model
also drained meltwater too quickly during warm hours, which erased the
evening freeze entirely; the tests caught that.

### Accomplishments that I'm proud of

- On the day I built it, Sapporo's real forecast was a textbook
  melt-freeze day (−10 °C morning, +3 °C afternoon, sub-zero night) — and
  YukiGuard correctly produced a next-morning ice warning from the live
  data with no hand-tuning.
- The whole app is dependency-free and works by simply opening the page.

### What I learned

That the dangerous variable is a *state* (what is on the ground), not a
*measurement* (what is in the air) — and that a tiny physical simulation
beats a pile of if-statements on raw values. I also learned how much free,
high-quality public weather infrastructure (Open-Meteo) a student can
build on.

### What's next for YukiGuard

- Push-style morning alerts ("tomorrow at 7 am: high ice risk") via a small
  notification service.
- Slip-risk overlays on walking routes, not just single points.
- Calibration against published fall/ambulance statistics by city.
- A Japanese-language UI for the elderly residents who need it most.

## Built with

JavaScript · HTML5 · CSS3 · Open-Meteo API · GitHub Pages · Node.js (tests)

## AI tools disclosure (required by GenHacks rules — list all tools used)

An AI assistant (Muse, by Anthropic) was used to help write code and
documentation for this project. All design decisions, the risk model and
testing are the author's; AI tool use is permitted under the GenHacks rules
when listed, and it is listed here.

## Submission checklist

- [x] New project, built during the GenHacks period (Nov 1 – Dec 26, 2026); no pre-existing project reused
- [x] Public code repository: https://github.com/maebahesioru/yukiguard
- [x] Live demo URL: https://maebahesioru.github.io/yukiguard/
- [x] Track selected: Healthcare & Environmental
- [ ] Demo video (≤3 min, YouTube/Vimeo, embedding enabled) — record with docs/DEMO_SCRIPT.md
- [ ] Join the hackathon on Devpost and add the project (browser step)
- [ ] Team members: solo entrant only
- [ ] No payment made; no X/Twitter post required or made
