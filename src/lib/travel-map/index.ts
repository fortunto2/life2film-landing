/**
 * The travel map video (/tools/travel-map-video/): the places of a trip, typed or read from its photos,
 * into a film of the route drawing itself on a map. places.ts finds them, route.ts times them, draw.ts
 * paints a frame; here they are put together and written as an MP4. Nothing is uploaded.
 */
import type { Lang } from '../../i18n';
import { FPS, canvasMp4 } from '../canvas-out';
import { laySong } from '../holiday-video-maker';
import { drawFrame, type Scene } from './draw';
import { distance, nearestCity, type City, type Point } from './places';

export { drawFrame, loadWorld, type Look, type Scene, type World } from './draw';
export { cityName, countryName, findCities, loadCities, nearestCity, readPlaces, shotPlace, type City, type Point } from './places';
export { MAX_STOPS, planRoute, type Stop, type Travel } from './route';

export const SIZES = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080] } as const;
export type Shape = keyof typeof SIZES;

/** The route on the map before the person adds a place of their own. */
export const EXAMPLES: Partial<Record<Lang, string>> = {
  en: 'Lisbon, Paris, Rome, Athens, Istanbul',
  es: 'Madrid, París, Roma, Atenas, Estambul',
  pt: 'São Paulo, Lisboa, Paris, Roma',
  tr: 'İstanbul, Ankara, Nevşehir, Antalya, İzmir',
  id: 'Jakarta, Bandung, Yogyakarta, Surabaya, Denpasar',
  ru: 'Москва, Стамбул, Афины, Рим, Париж',
};

export interface PlacedShot { file: File; at: Date | null; place: Point }

/**
 * The stops a pile of photos makes: in the order they were taken, a new stop where one is more than
 * `apart` km from the stop before. Too many for one film, and the same walk is done with longer steps.
 * With no room (`max` under 1) there are none: any photo makes at least one stop, however long the steps.
 */
export function stopsFromPhotos(shots: PlacedShot[], cities: City[], max: number): { place: Point; city: City | null; shots: PlacedShot[] }[] {
  if (max < 1) return [];
  const order = [...shots].sort((a, b) => (a.at ? +a.at : Infinity) - (b.at ? +b.at : Infinity) || 0);
  for (let apart = 30; ; apart *= 1.6) {
    const stops: { place: Point; city: City | null; shots: PlacedShot[] }[] = [];
    for (const s of order) {
      const last = stops.at(-1), city = nearestCity(cities, s.place);
      if (last && (distance(last.place, s.place) <= apart || (city && city === last.city))) last.shots.push(s);
      else stops.push({ place: s.place, city, shots: [s] });
    }
    if (stops.length <= max) return stops;
  }
}

export async function renderMap(scene: Scene, shape: Shape, song: File | null, onStage?: (stage: 'render' | 'sound', fraction: number) => void): Promise<{ blob: Blob; duration: number }> {
  const [W, H] = SIZES[shape];
  const { ctx, vsource, asource, finish } = await canvasMp4(W, H, song !== null);
  const frames = Math.round(scene.route.duration * FPS);
  for (let i = 0; i < frames; i++) {
    drawFrame(ctx, scene, i / FPS, W, H);
    await vsource.add(i / FPS, 1 / FPS);
    if (i % 15 === 0) onStage?.('render', i / frames);
  }
  vsource.close();
  if (asource && song) {
    onStage?.('sound', 0);
    await laySong(asource, song, frames / FPS);
  }
  return { blob: await finish(), duration: frames / FPS };
}
