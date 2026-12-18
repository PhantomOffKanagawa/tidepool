// What the page tells the pool about the room and the time, and what the readings mean. The panel's comfortable
// temperature, 50 % and fresh air are the middle: nothing is changed there. What the readings do to the pool is worked out by the C++ engine alone
// (airStep in native/src/world.cpp), which eases toward them; the formulas here are the same ones, for tests and for what the page says about the air.
import { clamp, TAU } from '../core/math.js';
import device from '../../native/pool.config.mjs';
/** The room temperature in °C at which nothing changes: the panel's, so that the same reading gives the same pool on both. */
export const COMFORT = device.comfort ?? 22;
/** How tall humidity lets plants get: .78 at 50 %, 1 at 60 %, 1.5 from 83 %. */
export const growthAt = hum => clamp((hum - 15) / 45, .15, 1.5);
/** How dusty the air is, 0..1, from PM2.5 in µg/m³: up to 8 is clean, from 70 it is as bad as it gets. */
/** 0 by day .. 1 at night for an hour of the day (0..24): dusk from 19 to 21, dawn from 6 to 8. The panel gets the night from the height of the sun instead (sun() in native/esphome/components/tidepool/tidepool.h). */
export const nightAt = hour => { const k = clamp(hour < 12 ? (8 - hour) / 2 : (hour - 19) / 2, 0, 1); return k * k * (3 - 2 * k); };
/** The time of year: 0 midwinter, .25 spring, .5 midsummer, .75 autumn. ms since 1970. As season() in native/esphome/components/tidepool/tidepool.h. */
export const yearAt = (ms, south = false) => ((ms / 864e5 + 10.5) / 365.2425 + (south ? .5 : 0)) % 1;
/** Whether it is summer in January here, judged by summer time. */
export const isSouth = (year = new Date().getFullYear()) => new Date(year, 0, 15).getTimezoneOffset() < new Date(year, 6, 15).getTimezoneOffset();
/** How far one plant has come up in a pool that has grown in this far (0..1); k, 0..1, is its luck. As ripe() in native/src/plants.cpp. */
export const ripe = (age, k) => { const from = Math.max(0, k * .8 - .2); return age >= 1 ? 1 : age < from ? 0 : clamp(.25 + (age - from) / .4 * .75, 0, 1); };
/** -1 cold (12 °C below comfortable) .. 0 comfortable .. 1 hot (12 °C above). As WARMTH in native/src/world.cpp. */
export const warmthAt = (temp, comfort = COMFORT) => clamp((temp - comfort) / 12, -1, 1);
/** Seconds that a day or a year lasts when it is sped up. */
export const CYCLE = 240;
/** Day and night as chosen (day, clock, night, cycle) at pool time t: 0 by day .. 1 at night, -1 when there is no day and night. */
export function nightOf(sky, t) {
  const hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; }, want = { night: 1, dusk: .5, clock: hour, cycle: () => 12 + t / CYCLE * 24 }[sky];
  return want === undefined ? -1 : typeof want === 'number' ? want : nightAt(want() % 24);
}
const SEASON = { winter: () => 0, spring: () => .25, summer: () => .5, autumn: () => .75, now: () => yearAt(Date.now(), isSouth()), cycle: t => t / CYCLE % 1 };
/** The time of year as chosen (none, now, a season, cycle) at pool time t: 0 midwinter .. .5 midsummer, -1 without seasons. */
export const yearOf = (season, t) => SEASON[season]?.(t) ?? -1;
/** The readings of a room through a day, for "Play a day in a room": people come in, CO2 climbs, a window opens, it clears. */
export function demoRoom(t) {
  const ph = (t % 150) / 150;
  return { co2: ph < .6 ? 520 + 1700 * (ph / .6) ** 1.3 : 2220 - 1700 * Math.min(1, (ph - .6) / .12), temp: 21 + 4 * Math.sin(t * TAU / 150 - 1), hum: 45 + 25 * Math.sin(t * TAU / 210) };
}
