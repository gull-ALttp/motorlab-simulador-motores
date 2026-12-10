/** Air-standard four-stroke cylinder model. SI internally; no external dependencies. */
export const AIR = Object.freeze({ gamma: 1.4, R: 287, cv: 717, cp: 1004, lhv: 44e6 });

export const DEFAULTS = Object.freeze({ rpm: 1800, cylinders: 4, layout: 'inline', bore: 0.086, stroke: 0.086, compression: 10, advance: 12, initialTemp: 300, initialPressure: 1e5, cycle: 'otto', load: 0.65 });

export function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

export function geometry(thetaDeg, config) {
  const r = config.stroke / 2;
  const rod = config.stroke * 1.75;
  const a = thetaDeg * Math.PI / 180;
  const area = Math.PI * config.bore ** 2 / 4;
  const swept = area * config.stroke;
  const clearance = swept / (config.compression - 1);
  const travel = r * (1 - Math.cos(a)) + rod - Math.sqrt(Math.max(0, rod ** 2 - (r * Math.sin(a)) ** 2));
  return { area, swept, clearance, travel, volume: clearance + area * travel, pistonPosition: travel / config.stroke };
}

/** Piston pin and crank pin coordinates relative to the crankshaft center. */
export function mechanismPoints(thetaDeg, config) {
  const radius = config.stroke / 2, rodLength = config.stroke * 1.75;
  const a = thetaDeg * Math.PI / 180;
  const crankX = radius * Math.sin(a), crankY = -radius * Math.cos(a);
  const pistonY = crankY - Math.sqrt(Math.max(0, rodLength ** 2 - crankX ** 2));
  return { crankX, crankY, pistonX: 0, pistonY, rodLength };
}

const volumeAt = (deg, c) => geometry(deg, c).volume;

export function simulate(config = DEFAULTS, stepDeg = 2) {
  const c = { ...DEFAULTS, ...config };
  c.rpm = clamp(+c.rpm, 600, 6000);
  c.cylinders = clamp(Math.round(+c.cylinders), 1, 12);
  c.bore = clamp(+c.bore, 0.06, 0.12);
  c.stroke = clamp(+c.stroke, 0.05, 0.11);
  c.compression = clamp(+c.compression, 7, 14);
  c.advance = clamp(+c.advance, 0, 35);
  c.initialTemp = clamp(+c.initialTemp, 260, 360);
  c.initialPressure = clamp(+c.initialPressure, 80000, 120000);
  c.load = clamp(+c.load, 0.1, 1);
  c.cycle = c.cycle === 'diesel' ? 'diesel' : 'otto';
  c.layout = ['inline','v','boxer'].includes(c.layout) ? c.layout : 'inline';
  const { gamma, R, cv, cp, lhv } = AIR;
  const Vc = volumeAt(0, c), Vmax = volumeAt(180, c), swept = Vmax - Vc;
  const p0 = c.initialPressure, t0 = c.initialTemp;
  // Diesel heat addition begins at TDC and continues into the power stroke;
  // Otto heat addition is idealized at the user-selected spark advance.
  const startAngle = c.cycle === 'diesel' ? 720 : 720 - c.advance;
  const vIgn = c.cycle === 'diesel' ? Vc : volumeAt(startAngle, c);
  const tIgn = t0 * (Vmax / vIgn) ** (gamma - 1), pIgn = p0 * (Vmax / vIgn) ** gamma;
  const qIn = 680000 * c.load;
  let tBurn, pBurn, vCut = vIgn;
  if (c.cycle === 'diesel') {
    tBurn = tIgn + qIn / cp;
    vCut = Math.min(Vmax, vIgn * tBurn / tIgn);
    pBurn = pIgn;
  } else {
    tBurn = tIgn + qIn / cv;
    pBurn = pIgn * tBurn / tIgn;
  }
  const tTdc = tBurn * (vIgn / Vc) ** (gamma - 1);
  const pTdc = pBurn * (vIgn / Vc) ** gamma;
  const trace = [];
  const maxAngle = Math.ceil(720 / stepDeg) * stepDeg;
  for (let deg = 0; deg <= maxAngle; deg += stepDeg) {
    const theta = Math.min(deg, 720), V = volumeAt(theta, c);
    let T, P, phase;
    if (theta <= 180) {
      phase = 'power';
      if (c.cycle === 'diesel' && V <= vCut) {
        // Ideal Diesel heat addition: constant pressure until the cut-off volume.
        T = tIgn * (V / Vc); P = pIgn;
      } else if (c.cycle === 'diesel') {
        T = tBurn * (vCut / V) ** (gamma - 1); P = pBurn * (vCut / V) ** gamma;
      } else {
        T = tTdc * (Vc / V) ** (gamma - 1); P = pTdc * (Vc / V) ** gamma;
      }
    } else if (theta <= 360) {
      phase = 'exhaust'; T = t0; P = p0 * 1.04;
    } else if (theta <= 540) {
      phase = 'intake'; T = t0; P = p0;
    } else if (theta < startAngle || (c.cycle === 'diesel' && theta === 720)) {
      phase = 'compression'; T = t0 * (Vmax / V) ** (gamma - 1); P = p0 * (Vmax / V) ** gamma;
    } else if (c.cycle === 'otto') {
      phase = 'compression';
      T = tBurn * (vIgn / V) ** (gamma - 1); P = pBurn * (vIgn / V) ** gamma;
    } else {
      phase = 'compression'; T = t0 * (Vmax / V) ** (gamma - 1); P = p0 * (Vmax / V) ** gamma;
    }
    const entropy = cv * Math.log(T / t0) + R * Math.log(V / Vmax);
    trace.push({ angle: theta, volume: V, pressure: P, temperature: T, entropy, phase });
  }
  // Trapezoidal indicated work, with intake/exhaust manifold pressure approximations.
  let work = 0;
  for (let i = 1; i < trace.length; i++) work += (trace[i - 1].pressure + trace[i].pressure) / 2 * (trace[i].volume - trace[i - 1].volume);
  const imep = work / swept;
  const fmep = 65000 + 12 * c.rpm; // simple speed-dependent friction estimate in Pa
  const bmep = Math.max(0, imep - fmep);
  const indicatedEfficiency = Math.max(0, work / (qIn * (p0 * Vmax / (R * t0))));
  const displacement = swept * c.cylinders;
  const torque = bmep * displacement / (4 * Math.PI);
  const power = torque * (c.rpm * 2 * Math.PI / 60);
  const fuelPerCycle = qIn * p0 * Vmax / (R * t0) / lhv;
  const fuelRate = fuelPerCycle * c.cylinders * c.rpm / 120;
  const bsfc = power > 1 ? fuelRate * 3.6e9 / power : null;
  const meanPistonSpeed = 2 * c.stroke * c.rpm / 60;
  return {
    config: c, trace, geometry: { swept, clearance: Vc, maxVolume: Vmax, vIgn },
    metrics: { rpm: c.rpm, torque, power, displacement, maxPressure: Math.max(...trace.map(x => x.pressure)), maxTemperature: Math.max(...trace.map(x => x.temperature)), indicatedEfficiency, meanPistonSpeed, imep, bmep, bsfc, fuelRate, qIn },
    states: { tIgn, pIgn, tBurn, pBurn, tTdc, pTdc, vCut },
  };
}

export function crankPosition(thetaDeg, config) { return geometry(thetaDeg, config); }

export function phaseAt(theta) {
  const a = ((theta % 720) + 720) % 720;
  if (a < 180) return 'power';
  if (a < 360) return 'exhaust';
  if (a < 540) return 'intake';
  return 'compression';
}

/** Steady-state brake curves at a fixed geometry and load; friction is approximate. */
export function performanceSweep(config, count = 19) {
  return Array.from({ length: count }, (_, i) => {
    const rpm = 600 + i * (5400 / (count - 1));
    const m = simulate({ ...config, rpm }).metrics;
    return { rpm, torque: m.torque, power: m.power };
  });
}
