import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decode, drawFrame } from './draw';
import { cityName, countryName, distance, exifPlace, findCities, fold, moviePlace, nearestCity, parseCities, readPlaces } from './places';
import { MAX_STOPS, WORLD, along, fit, planRoute, project, progress, viewAt, type Stop } from './route';
import { EXAMPLES, stopsFromPhotos, type PlacedShot } from './index';

const cities = parseCities(JSON.parse(readFileSync('public/maps/cities.json', 'utf8')));
const world = JSON.parse(readFileSync('public/maps/world.json', 'utf8')) as Record<'land' | 'lakes' | 'borders', number[][]>;
const first = (q: string, lang: 'en' | 'ru' | 'tr' | 'es' = 'en') => findCities(cities, q, lang)[0];
const stop = (q: string): Stop => { const c = first(q); return { lat: c.lat, lon: c.lon, label: cityName(c, 'en') }; };

describe('places', () => {
  it('finds a city by its name in any language, accents or not, the biggest first', () => {
    expect([countryName(first('paris'), 'en'), countryName(first('Florence, US'), 'en'), countryName(first('florence'), 'en')]).toEqual(['France', 'United States', 'Italy']);
    expect(cityName(first('стамбул', 'ru'), 'en')).toBe('Istanbul');
    expect(cityName(first('ESTAMBUL', 'es'), 'es')).toBe('Estambul');
    expect(cityName(first('sao paulo'), 'en')).toBe('São Paulo');
    expect(cityName(first('york'), 'en')).not.toBe('New York City'); // York itself starts with the word
    expect(findCities(cities, 'york', 'en').map((c) => cityName(c, 'en'))).toContain('New York City');
    expect(findCities(cities, 'zzzz', 'en')).toEqual([]);
    expect(findCities(cities, ' ', 'en')).toEqual([]);
    expect(fold('İzmir')).toBe('izmir');
  });
  it('an exact name goes before a bigger city that only starts with it', () => {
    expect(cityName(first('Nice'), 'en')).toBe('Nice');
    expect(cityName(first('Rome'), 'en')).toBe('Rome');
    expect(cityName(first('Bari'), 'en')).toBe('Bari');
  });
  it('reads a pasted list, and «city, country» as one place', () => {
    const names = (q: string) => readPlaces(cities, q, 'en').found.map((c) => cityName(c, 'en'));
    expect(names('Istanbul, Rome, Lisbon')).toEqual(['Istanbul', 'Rome', 'Lisbon']);
    expect(names('Florence, US')).toHaveLength(1);
    expect(names('Rome, Paris')).toEqual(['Rome', 'Paris']);
    expect(readPlaces(cities, 'Rome, Qwertyville', 'en').missing).toEqual(['Qwertyville']);
  });
  it('knows every place of the example routes, each in its page’s language', () => {
    for (const [lang, line] of Object.entries(EXAMPLES)) {
      const { found, missing } = readPlaces(cities, line, lang as 'en');
      expect(missing).toEqual([]);
      expect(found.map((c) => cityName(c, lang as 'en'))).toEqual(line.split(', '));
    }
  });
  it('knows a city by its Brazilian name and by the European one', () => {
    for (const pair of ['Nova York,Nova Iorque', 'Moscou,Moscovo', 'Amsterdã,Amesterdão', 'Madri,Madrid', 'Cingapura,Singapura', 'Bangkok,Banguecoque']) {
      const [brazil, portugal] = pair.split(',');
      expect(cityName(findCities(cities, brazil, 'pt')[0], 'pt'), brazil).toBe(brazil);
      expect(cityName(findCities(cities, portugal, 'pt')[0], 'pt'), portugal).toBe(brazil);
    }
  });

  it('names no country on disputed ground', () => {
    expect(countryName(first('Simferopol'), 'en')).toBe('');
  });
  it('a place takes the big city near it, not a suburb, and none in the ocean', () => {
    expect(cityName(nearestCity(cities, { lat: 41.02, lon: 28.97 })!, 'en')).toBe('Istanbul');
    expect(nearestCity(cities, { lat: -40, lon: -120 })).toBeNull();
    expect(distance({ lat: 41.01, lon: 28.98 }, { lat: 51.51, lon: -0.13 })).toBeGreaterThan(2480);
    expect(distance({ lat: 41.01, lon: 28.98 }, { lat: 51.51, lon: -0.13 })).toBeLessThan(2520);
  });
});

/** A minimal JPEG-like buffer: «Exif\0\0», a TIFF header, IFD0 with a GPS pointer, the GPS block. */
function exif(lat: [number, number, number], latRef: string, lon: [number, number, number], lonRef: string, le: boolean): ArrayBuffer {
  const b = new ArrayBuffer(200), v = new DataView(b), at = 12;
  [...'Exif'].forEach((c, i) => v.setUint8(6 + i, c.charCodeAt(0)));
  v.setUint16(at, le ? 0x4949 : 0x4d4d); v.setUint16(at + 2, 42, le); v.setUint32(at + 4, 8, le);
  v.setUint16(at + 8, 1, le); v.setUint16(at + 10, 0x8825, le); v.setUint16(at + 12, 4, le); v.setUint32(at + 14, 1, le); v.setUint32(at + 18, 26, le);
  const g = at + 26;
  v.setUint16(g, 4, le);
  ([[1, latRef], [2, 80], [3, lonRef], [4, 104]] as [number, string | number][]).forEach(([tag, value], i) => {
    const e = g + 2 + i * 12;
    v.setUint16(e, tag, le);
    if (typeof value === 'string') v.setUint8(e + 8, value.charCodeAt(0)); else v.setUint32(e + 8, value, le);
  });
  [lat, lon].forEach((dms, k) => dms.forEach((n, i) => { v.setUint32(at + 80 + k * 24 + i * 8, Math.round(n * 100), le); v.setUint32(at + 84 + k * 24 + i * 8, 100, le); }));
  return b;
}

describe('where a file was shot', () => {
  it('reads the GPS of a photo in both byte orders and all four corners of the world', () => {
    for (const le of [true, false]) {
      const p = exifPlace(exif([36, 53, 48.8], 'N', [30, 42, 48], 'E', le))!;
      expect(p.lat).toBeCloseTo(36.8969, 3); expect(p.lon).toBeCloseTo(30.7133, 3);
      const q = exifPlace(exif([22, 54, 0], 'S', [43, 12, 0], 'W', le))!;
      expect(q.lat).toBeCloseTo(-22.9, 3); expect(q.lon).toBeCloseTo(-43.2, 3);
    }
  });
  it('says nothing for a photo without a place, a zeroed one or a damaged one', () => {
    expect(exifPlace(exif([0, 0, 0], 'N', [0, 0, 0], 'E', true))).toBeNull();
    expect(exifPlace(new ArrayBuffer(64))).toBeNull();
    expect(exifPlace(exif([36, 53, 48.8], 'N', [30, 42, 48], 'E', true).slice(0, 60))).toBeNull();
  });
  it('reads a phone clip’s place', () => {
    const moov = (s: string) => new TextEncoder().encode(`moov....${s}`).buffer as ArrayBuffer;
    expect(moviePlace(moov('+36.8969+030.7133+039.000/'))).toEqual({ lat: 36.8969, lon: 30.7133 });
    expect(moviePlace(moov('-22.9000-043.2000/'))).toEqual({ lat: -22.9, lon: -43.2 });
    expect(moviePlace(moov('2026-06-03T14:22:10+0300'))).toBeNull();
  });
  it('makes stops from photos: by time, a day around one city is one stop, a return is a new one', () => {
    const shot = (day: number, lat: number, lon: number): PlacedShot => ({ file: { name: `${day}` } as File, at: new Date(2026, 5, day), place: { lat, lon } });
    const trip = [shot(4, 41.9, 12.5), shot(1, 41.01, 28.98), shot(2, 41.05, 29.02), shot(6, 41.02, 28.95)];
    const stops = stopsFromPhotos(trip, cities, MAX_STOPS);
    expect(stops.map((s) => cityName(s.city!, 'en'))).toEqual(['Istanbul', 'Rome', 'Istanbul']);
    expect(stops[0].shots).toHaveLength(2);
    const long = Array.from({ length: 60 }, (_, i) => shot(1 + i / 10, 10 + i, 10 + i));
    expect(stopsFromPhotos(long, cities, MAX_STOPS).length).toBeLessThanOrEqual(MAX_STOPS);
    expect(stopsFromPhotos(long, cities, MAX_STOPS).length).toBeGreaterThan(4);
  });
  it('with no room left on the route makes no stops, and ends (one GPS photo on a full route hung the tab)', () => {
    // A guard inside the loop: the old code never came back, and a test cannot time out a busy loop.
    let reads = 0;
    const one: PlacedShot = { file: new File([], 'a.jpg'), at: null, get place() { if (++reads > 1000) throw new Error('it loops for ever'); return { lat: 41, lon: 29 }; } };
    expect(stopsFromPhotos([one], cities, 0)).toEqual([]);
    expect(stopsFromPhotos([one], cities, 1)).toHaveLength(1);
  });
});

describe('the route', () => {
  it('goes the short way round: Tokyo to Los Angeles over the Pacific', () => {
    const r = planRoute([stop('Tokyo'), stop('Los Angeles')], 'auto', 1080, 1920);
    expect(r.points[1][0]).toBeGreaterThan(r.points[0][0]);
    expect(Math.abs(r.points[1][0] - r.points[0][0])).toBeLessThan(WORLD / 2);
  });
  it('flies long legs and drives short ones; the choice overrides', () => {
    const trip = [stop('Paris'), stop('Rome'), stop('Florence')];
    expect(planRoute(trip, 'auto', 1080, 1920).legs.map((l) => l.plane)).toEqual([true, false]);
    expect(planRoute(trip, 'plane', 1080, 1920).legs.every((l) => l.plane)).toBe(true);
    expect(planRoute(trip, 'line', 1080, 1920).legs.some((l) => l.plane)).toBe(false);
  });
  it('keeps the traveller and both ends of the leg in the frame, in every shape, with no jump of the camera', () => {
    const trips = [['Istanbul', 'Antalya', 'Nevşehir'], ['Tokyo', 'Los Angeles', 'New York', 'London'], ['Sydney', 'Auckland', 'Santiago'], ['Rome', 'Florence', 'Rome']].map((t) => t.map(stop));
    for (const [W, H] of [[1080, 1920], [1920, 1080], [1080, 1080]]) for (const trip of trips) {
      const r = planRoute(trip, 'auto', W, H);
      let before = viewAt(r, 0);
      for (let t = 0; t <= r.duration; t += 1 / 30) {
        const v = viewAt(r, t);
        expect(Math.abs(Math.log(v.scale / before.scale))).toBeLessThan(0.35);
        expect(Math.hypot(v.x - before.x, v.y - before.y) * v.scale).toBeLessThan(W * 0.35);
        before = v;
        const leg = r.legs.find((l) => t >= l.start && t <= l.end);
        for (const [x, y] of leg ? [leg.from, leg.to, along(leg, progress(leg, t))] : []) {
          expect(Math.abs((x - v.x) * v.scale)).toBeLessThan(W / 2);
          expect(Math.abs((y - v.y) * v.scale)).toBeLessThan(H / 2);
        }
      }
    }
  });
  it('ends on the whole route, a trip round the world in a tall frame included', () => {
    const world = ['Lisbon', 'Istanbul', 'Bangkok', 'Tokyo', 'Honolulu', 'New York', 'Lisbon'].map(stop);
    for (const [W, H] of [[1080, 1920], [1920, 1080], [1080, 1080]]) for (const trip of [world, world.slice(0, 3)]) {
      const r = planRoute(trip, 'auto', W, H), v = viewAt(r, r.duration);
      for (const [x, y] of r.points) {
        expect(Math.abs((x - v.x) * v.scale)).toBeLessThan(W * 0.45);
        expect(Math.abs((y - v.y) * v.scale)).toBeLessThan(H * 0.42);
      }
    }
    const near = planRoute(world.slice(0, 3), 'auto', 1080, 1920);
    expect(1920 / viewAt(near, 0).scale).toBeLessThanOrEqual(WORLD + 1); // no bare edge of the map unless it is needed
  });
  it('one stop, or the same one twice, is still a film', () => {
    for (const trip of [[stop('Rome')], [stop('Rome'), stop('Rome')]]) {
      const r = planRoute(trip, 'auto', 1080, 1920);
      expect(r.duration).toBeGreaterThan(3);
      expect(Number.isFinite(viewAt(r, 1).scale)).toBe(true);
    }
    expect(Number.isFinite(fit([[1, 1]], 1080, 1920).scale)).toBe(true);
  });
  it('adds up the kilometres and ends after the last arrival', () => {
    const r = planRoute([stop('Istanbul'), stop('London')], 'auto', 1080, 1920);
    expect(Math.round(r.km / 10)).toBeCloseTo(250, -1);
    expect(r.duration).toBeGreaterThan(r.legs[0].end + 3);
  });
});

describe('the map file', () => {
  it('has the land where cities stand', () => {
    const land = world.land.map((l) => decode(l, true));
    const inside = (lat: number, lon: number) => {
      const [x, y] = project({ lat, lon });
      let odd = false;
      for (const { points: p, box } of land) {
        if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd;
      }
      return odd;
    };
    for (const [lat, lon] of [[48.85, 2.35], [39.93, 32.86], [55.75, 37.62], [-15.8, -47.9], [-7.8, 110.4]]) expect(inside(lat, lon)).toBe(true);
    for (const [lat, lon] of [[35, 18], [0, -30], [30, -150]]) expect(inside(lat, lon)).toBe(false);
  });
});

it('draws land at the last Los Angeles pin after three Pacific crossings', () => {
  const stops = ['Tokyo', 'Los Angeles', 'London', 'Tokyo', 'Los Angeles', 'London', 'Tokyo', 'Los Angeles'].map(stop);
  const route = planRoute(stops, 'plane', 1920, 1080);
  const view = viewAt(route, route.duration);
  const pin = (route.points.at(-1)![0] - view.x) * view.scale + 960;
  const coast = decode([-11800, 3400, 300, 0, 0, 300], true);
  const starts: number[] = [];
  const done = new Error('land filled');
  const ctx = {
    fillRect() {}, beginPath() {}, moveTo(x: number) { starts.push(x); },
    lineTo() {}, closePath() {}, fill() { throw done; },
  } as unknown as CanvasRenderingContext2D;
  expect(() => drawFrame(ctx, {
    world: { land: [coast], lakes: [], borders: [] }, stops, route, look: 'day', title: '', end: '', distance: String,
  }, route.duration, 1920, 1080)).toThrow(done);
  expect(starts.at(-1)).toBeCloseTo(pin, 0);
});
