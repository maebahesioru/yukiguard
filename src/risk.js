/*
 * YukiGuard risk engine.
 *
 * Pure functions, no dependencies. Works in the browser (window.YukiRisk)
 * and in Node (module.exports) so the exact same code that ships in the
 * app is the code covered by the unit tests.
 *
 * Model summary
 * -------------
 * Slipperiness on winter sidewalks is mostly a surface-state problem, not
 * just an air-temperature problem. The engine therefore simulates a simple
 * "surface wetness" state hour by hour:
 *
 *   - Rain and melting snow (air temp above 0 C while snow is falling or
 *     lying) make the surface wet.
 *   - Wetness drains / evaporates slowly.
 *   - When a wet surface meets sub-zero air, it freezes: that is the
 *     melt-freeze (black ice) cycle responsible for a large share of
 *     pedestrian falls in snowy cities.
 *
 * Per-hour slip risk combines:
 *   frozen wet surface, rain falling on a cold surface, fresh snowfall
 *   (loose snow hides ice and is itself slippery), and a compacted-snow
 *   base level after heavy snow days.
 *
 * Cold risk uses the standard Environment Canada wind-chill formula and
 * maps it to frostbite-oriented risk bands.
 */
(function (global) {
  "use strict";

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  /** Environment Canada wind chill. windKmh in km/h, tempC in deg C. */
  function windChill(tempC, windKmh) {
    if (tempC > 10 || windKmh <= 4.8) return tempC;
    var v = Math.pow(windKmh, 0.16);
    return 13.12 + 0.6215 * tempC - 11.37 * v + 0.3965 * tempC * v;
  }

  /** Cold-stress risk 0..100 from wind chill. */
  function coldRisk(tempC, windKmh) {
    var wc = windChill(tempC, windKmh);
    if (wc > -10) return 0;
    if (wc > -18) return 25 + (-10 - wc) * 2.5; // -10..-18 -> 25..45
    if (wc > -28) return 45 + (-18 - wc) * 3; //   -18..-28 -> 45..75
    if (wc > -40) return 75 + (-28 - wc) * 1.8; // -28..-40 -> 75..97
    return 100;
  }

  /**
   * Simulate surface wetness over an array of hourly records.
   * Each record: { temp, precip (mm), snowfall (cm) }.
   * Returns an array of wetness values 0..1 aligned with the input,
   * where each value is the wetness *during* that hour.
   */
  function simulateWetness(hours) {
    var wet = 0;
    var snowpack = 0; // cm of snow available to melt
    var out = [];
    for (var i = 0; i < hours.length; i++) {
      var h = hours[i];
      snowpack += h.snowfall || 0;
      // Rain wets the surface directly.
      wet += (h.precip || 0) * 0.35;
      // Snowmelt: warm air over a snowpack produces meltwater.
      if (h.temp > 0 && snowpack > 0) {
        var melt = Math.min(snowpack, h.temp * 0.35);
        snowpack -= melt;
        wet += melt * 0.5;
      }
      // Snowpack slowly compacts away even without melt.
      snowpack = Math.max(0, snowpack - 0.05);
      out.push(clamp(wet, 0, 1));
      // Drainage / evaporation. Below freezing the water does not drain:
      // it locks in as an ice layer and persists until a real thaw.
      var decay = h.temp > 2 ? 0.18 : h.temp > 0 ? 0.08 : 0.01;
      wet = Math.max(0, wet - decay);
    }
    return out;
  }

  /** Total snowfall in the 24 h ending at index i (inclusive). */
  function snowLast24(hours, i) {
    var s = 0;
    for (var j = Math.max(0, i - 23); j <= i; j++) s += hours[j].snowfall || 0;
    return s;
  }

  /**
   * Slip risk 0..100 for one hour.
   * wetness: simulated surface wetness for that hour (0..1).
   */
  function slipRisk(hour, wetness, snow24) {
    var risk = 0;
    var factors = [];

    // Frozen wet surface (black ice / melt-freeze).
    if (wetness > 0.15 && hour.temp <= 0.5) {
      var f = wetness * 75 + clamp((0.5 - hour.temp) * 2, 0, 15);
      risk += f;
      factors.push("frozen wet surface");
    }
    // Rain falling onto a cold surface freezes on contact.
    if ((hour.precip || 0) > 0 && hour.temp <= 1) {
      risk += 40;
      factors.push("rain on cold surface");
    }
    // Fresh snow: loose, hides ice, slippery underfoot.
    if ((hour.snowfall || 0) > 0) {
      var fs = Math.min(35, hour.snowfall * 14);
      risk += fs;
      if (fs >= 10) factors.push("fresh snowfall");
    }
    // Compacted snow base after a snowy day.
    if (snow24 > 5 && hour.temp < 1) {
      risk += 18;
      factors.push("compacted snow");
    }
    // Near-zero "greasy" band: thin water film over ice around 0 C.
    if (wetness > 0.3 && hour.temp > -1 && hour.temp <= 0.5) {
      risk += 12;
      factors.push("water film on ice");
    }
    return { risk: Math.round(clamp(risk, 0, 100)), factors: factors };
  }

  function level(risk) {
    if (risk >= 75) return { key: "severe", label: "Severe" };
    if (risk >= 50) return { key: "high", label: "High" };
    if (risk >= 25) return { key: "moderate", label: "Moderate" };
    return { key: "low", label: "Low" };
  }

  /**
   * Analyse an hourly forecast array.
   * hours: [{ time: "2026-12-23T07:00", temp, precip, snowfall, wind, code }]
   * nowIndex: index of the current hour inside the array.
   *
   * Returns per-hour analysis plus a summary for "today" (the 24 h window
   * starting at nowIndex) and a next-morning ice prediction.
   */
  function analyse(hours, nowIndex) {
    var wetness = simulateWetness(hours);
    var per = hours.map(function (h, i) {
      var slip = slipRisk(h, wetness[i], snowLast24(hours, i));
      var cold = Math.round(coldRisk(h.temp, h.wind || 0));
      var overall = Math.round(Math.max(slip.risk, cold * 0.85));
      return {
        time: h.time,
        temp: h.temp,
        windChill: Math.round(windChill(h.temp, h.wind || 0) * 10) / 10,
        slip: slip.risk,
        cold: cold,
        overall: overall,
        level: level(overall),
        factors: slip.factors,
        blowingSnow: (h.wind || 0) >= 40 && (h.snowfall || 0) > 0,
      };
    });

    var today = per.slice(nowIndex, nowIndex + 24);
    var worst = today.reduce(function (a, b) {
      return b.overall > a.overall ? b : a;
    }, today[0]);

    // Safest 3-hour window inside today's remaining daylight-ish hours.
    var bestWindow = null;
    for (var s = 0; s + 3 <= today.length; s++) {
      var avg =
        (today[s].overall + today[s + 1].overall + today[s + 2].overall) / 3;
      if (!bestWindow || avg < bestWindow.avg) {
        bestWindow = { start: today[s].time, avg: Math.round(avg) };
      }
    }

    // Next-morning ice: surface still wet late this evening AND air drops
    // below zero overnight -> the melt-freeze trap for the morning commute.
    var morningIce = null;
    var eveningIdx = nowIndex + Math.max(0, 21 - parseInt(today[0].time.slice(11, 13), 10));
    for (var i = nowIndex; i < Math.min(per.length - 9, nowIndex + 30); i++) {
      var hourNum = parseInt(per[i].time.slice(11, 13), 10);
      if (hourNum >= 5 && hourNum <= 9) {
        var morning = per.slice(i, i + 3);
        var mMax = Math.max.apply(null, morning.map(function (m) { return m.slip; }));
        if (mMax >= 50) {
          morningIce = { time: per[i].time, slip: mMax };
          break;
        }
      }
    }

    return {
      perHour: per,
      today: today,
      worst: worst,
      bestWindow: bestWindow,
      morningIce: morningIce,
      eveningWetnessIndex: eveningIdx,
    };
  }

  /** Rule-based pedestrian advice from an analysed hour + summary. */
  function advice(analysis) {
    var out = [];
    var w = analysis.worst;
    if (w.factors.indexOf("frozen wet surface") >= 0 || analysis.morningIce) {
      out.push(
        "Expect black ice where the ground looks merely wet. Choose routes with gravel or salt treatment, and avoid polished stone, tile and metal plates."
      );
    }
    if (w.factors.indexOf("fresh snowfall") >= 0) {
      out.push(
        "Fresh snow hides ice underneath. Wear boots with deep tread and take shorter steps than usual."
      );
    }
    if (w.factors.indexOf("rain on cold surface") >= 0) {
      out.push(
        "Rain is freezing on contact with the cold ground. Postpone non-essential walking trips if you can."
      );
    }
    if (w.cold >= 50) {
      out.push(
        "Wind chill at the riskiest hour is low enough for frostbite on exposed skin. Cover ears, cheeks and fingers, and limit continuous time outside."
      );
    }
    if (analysis.today.some(function (h) { return h.blowingSnow; })) {
      out.push(
        "Blowing snow will cut visibility at times. Stay on lit, familiar routes and be extra careful at crossings."
      );
    }
    if (analysis.bestWindow) {
      out.push(
        "Safest 3-hour window today starts at " +
          analysis.bestWindow.start.slice(11, 16) +
          " (average risk " + analysis.bestWindow.avg + "/100)."
      );
    }
    if (out.length === 0) {
      out.push("Conditions look manageable. Normal winter footwear is fine, but stay alert on shaded slopes and bridge decks.");
    }
    return out;
  }

  var api = {
    clamp: clamp,
    windChill: windChill,
    coldRisk: coldRisk,
    simulateWetness: simulateWetness,
    slipRisk: slipRisk,
    level: level,
    analyse: analyse,
    advice: advice,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.YukiRisk = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
