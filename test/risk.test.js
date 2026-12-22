"use strict";
const test = require("node:test");
const assert = require("node:assert");
const R = require("../src/risk.js");

function hour(time, temp, precip, snowfall, wind) {
  return { time, temp, precip, snowfall, wind: wind || 5, code: 0 };
}

test("wind chill matches Environment Canada reference values", () => {
  // -10 C at 20 km/h -> about -17.9 C
  assert.ok(Math.abs(R.windChill(-10, 20) - -17.9) < 0.6);
  // Calm air: no wind chill adjustment.
  assert.strictEqual(R.windChill(-5, 3), -5);
  // Warm air: formula does not apply.
  assert.strictEqual(R.windChill(15, 30), 15);
});

test("cold risk bands rise as wind chill falls", () => {
  assert.strictEqual(R.coldRisk(0, 5), 0);
  assert.ok(R.coldRisk(-15, 20) > 30);
  assert.ok(R.coldRisk(-30, 30) > 70);
});

test("melt-freeze day: warm wet afternoon, freezing evening -> high slip risk", () => {
  // A classic Sapporo pattern: snowy cold morning, thaw at midday with
  // meltwater, then a sharp freeze in the evening.
  const hours = [];
  for (let i = 0; i < 48; i++) {
    const t = `2026-12-23T${String(i % 24).padStart(2, "0")}:00`;
    if (i < 8) hours.push(hour(t, -6, 0, 0.6, 8)); // morning snow
    else if (i < 16) hours.push(hour(t, 2.5, 0.4, 0, 8)); // thaw + drizzle
    else if (i < 24) hours.push(hour(t, -3, 0, 0, 8)); // evening freeze
    else hours.push(hour(t, -5, 0, 0, 8));
  }
  const a = R.analyse(hours, 0);
  const evening = a.perHour[18];
  assert.ok(
    evening.slip >= 50,
    `expected evening slip >= 50 after melt-freeze, got ${evening.slip}`
  );
  assert.ok(evening.factors.includes("frozen wet surface"));
});

test("dry cold day with no snow or rain stays low slip risk", () => {
  const hours = [];
  for (let i = 0; i < 48; i++) {
    hours.push(hour(`2026-12-23T${String(i % 24).padStart(2, "0")}:00`, -8, 0, 0, 6));
  }
  const a = R.analyse(hours, 0);
  assert.ok(a.worst.slip < 25, `expected low slip, got ${a.worst.slip}`);
});

test("rain on a cold surface is flagged as high risk immediately", () => {
  const r = R.slipRisk({ temp: 0, precip: 1.2, snowfall: 0 }, 0, 0);
  assert.ok(r.risk >= 40);
  assert.ok(r.factors.includes("rain on cold surface"));
});

test("heavy fresh snow raises slip risk and is named as a factor", () => {
  const r = R.slipRisk({ temp: -4, precip: 0, snowfall: 2.5 }, 0, 0);
  assert.ok(r.risk >= 30);
  assert.ok(r.factors.includes("fresh snowfall"));
});

test("morning ice prediction fires for the next commute window", () => {
  const hours = [];
  for (let i = 0; i < 48; i++) {
    const day = i < 24 ? "2026-12-23" : "2026-12-24";
    const t = `${day}T${String(i % 24).padStart(2, "0")}:00`;
    if (i >= 9 && i < 16) hours.push(hour(t, 3, 0.6, 0, 6)); // wet thaw day 1
    else if (i >= 24 && i < 33) hours.push(hour(t, -4, 0, 0, 6)); // frozen night/morning
    else hours.push(hour(t, i < 24 ? 0 : -2, 0, i < 9 ? 0.4 : 0, 6));
  }
  const a = R.analyse(hours, 10);
  assert.ok(a.morningIce, "expected a next-morning ice warning");
  assert.ok(a.morningIce.slip >= 50);
});

test("levels map onto the four public bands", () => {
  assert.strictEqual(R.level(10).key, "low");
  assert.strictEqual(R.level(30).key, "moderate");
  assert.strictEqual(R.level(60).key, "high");
  assert.strictEqual(R.level(90).key, "severe");
});
