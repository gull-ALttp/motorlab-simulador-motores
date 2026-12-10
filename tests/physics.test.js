import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, geometry, mechanismPoints, phaseAt, simulate } from '../src/physics.js';

test('slider-crank reaches dead centers with consistent cylinder volumes', () => {
  const tdc = geometry(0, DEFAULTS), bdc = geometry(180, DEFAULTS);
  assert.ok(Math.abs(tdc.travel) < 1e-12);
  assert.ok(Math.abs((bdc.volume / tdc.volume) - DEFAULTS.compression) < 1e-10);
  assert.ok(Math.abs((bdc.travel / DEFAULTS.stroke) - 1) < 1e-12);
});

test('connecting rod stays exactly between piston and crank pins through rotation', () => {
  for (let angle = 0; angle <= 720; angle += 13) {
    const p = mechanismPoints(angle, DEFAULTS);
    const distance = Math.hypot(p.crankX - p.pistonX, p.crankY - p.pistonY);
    assert.ok(Math.abs(distance - p.rodLength) < 1e-12);
  }
});

test('cycle phases cover the four strokes and repeat every 720 degrees', () => {
  assert.equal(phaseAt(20), 'power'); assert.equal(phaseAt(200), 'exhaust');
  assert.equal(phaseAt(400), 'intake'); assert.equal(phaseAt(600), 'compression');
  assert.equal(phaseAt(740), phaseAt(20));
});

test('Otto model returns finite positive physical metrics and responds to load', () => {
  const low = simulate({ ...DEFAULTS, load: 0.25 }), high = simulate({ ...DEFAULTS, load: 0.9 });
  for (const n of ['torque', 'power', 'displacement', 'maxPressure', 'maxTemperature', 'meanPistonSpeed']) assert.ok(Number.isFinite(high.metrics[n]) && high.metrics[n] > 0);
  assert.ok(high.metrics.maxPressure > low.metrics.maxPressure);
  assert.ok(high.metrics.torque >= low.metrics.torque);
  assert.equal(high.trace.length, 361);
});

test('Diesel heat addition is bounded and parameter ranges are clamped', () => {
  const result = simulate({ ...DEFAULTS, cycle: 'diesel', rpm: 99999, compression: 20, load: 3, bore: .2, stroke: 0, advance: 80, initialTemp: 900, initialPressure: 500000 });
  assert.equal(result.config.rpm, 6000); assert.equal(result.config.compression, 14); assert.equal(result.config.load, 1);
  assert.equal(result.config.bore,.12);assert.equal(result.config.stroke,.05);assert.equal(result.config.advance,35);
  assert.equal(result.config.initialTemp,360);assert.equal(result.config.initialPressure,120000);
  assert.ok(result.metrics.maxPressure > 0 && result.metrics.maxTemperature < 6000);
  assert.ok(result.metrics.power > 0 && result.metrics.bsfc > 0);
});
