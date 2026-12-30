/**
 * The montage as an edit an editor opens: which clip, which part of it, where on the timeline, plus
 * the song under it. Not markers on a gap (timeline-export.ts does that) but real cuts, so the
 * auto montage can be finished by hand in Premiere, DaVinci Resolve or Final Cut. The media stays
 * on the user's disk: the files reference clips by name and the editor relinks them.
 */
import { frames, timecode } from './timeline-export';

/** One shot of the edit: `file` from `srcIn` to `srcOut` (seconds of the clip), placed at `recIn`. */
export interface Cut {
  file: string;
  /** Which clip it is: two phones may both call theirs IMG_0001.MOV. */
  source?: number;
  srcIn: number; srcOut: number; recIn: number; speed?: number;
}

export interface EditOptions { title: string; rate: number; duration: number; song?: string; /** `Cut.source` of the clip whose own sound is the song. */ songSource?: number }

export type EditFormat = 'edl' | 'fcpxml' | 'otio';
export const EDIT_EXTENSION: Record<EditFormat, string> = { edl: 'edl', fcpxml: 'fcpxml', otio: 'otio' };

/** How long a cut lasts on the timeline (a sped-up shot is shorter than its source part). */
export const recLength = (c: Cut) => (c.srcOut - c.srcIn) / (c.speed || 1);

/** CMX 3600, the one every editor reads. Premiere and Resolve relink by the clip name comment. */
export function toEditEDL(cuts: Cut[], { title, rate, duration, song }: EditOptions): string {
  const tc = (s: number) => timecode(s, rate);
  const lines = [`TITLE: ${title}`, 'FCM: NON-DROP FRAME', ''];
  cuts.forEach((c, i) => {
    const n = String(i + 1).padStart(3, '0');
    const speed = c.speed || 1;
    // the source side is what the shot uses; the record side where it lands
    lines.push(`${n}  AX       V     C        ${tc(c.srcIn)} ${tc(c.srcIn + recLength(c) * speed)} ${tc(c.recIn)} ${tc(c.recIn + recLength(c))}`);
    if (Math.abs(speed - 1) > 0.001) lines.push(`M2   AX       ${(rate * speed).toFixed(1).padStart(5, '0')}                ${tc(c.srcIn)}`);
    lines.push(`* FROM CLIP NAME: ${c.file}`, '');
  });
  if (song) {
    const n = String(cuts.length + 1).padStart(3, '0');
    lines.push(`${n}  AX       A     C        ${tc(0)} ${tc(duration)} ${tc(0)} ${tc(duration)}`, `* FROM CLIP NAME: ${song}`, '');
  }
  return lines.join('\n');
}

/** `Cut.source` of the clip the song is, 0 for a song of its own. The song may be a copy: the BPM finder hands it over through the browser's storage. */
export const clipNumber = (clips: File[], song: File | null | undefined): number => !song ? 0 : 1 + (clips.includes(song) ? clips.indexOf(song)
  : clips.findIndex((c) => c.name === song.name && c.size === song.size && c.lastModified === song.lastModified));

const clipOf = (c: Cut) => c.source ?? c.file;

/** Each clip of the cuts once, with its path beside the edit file. A second clip of the same name gets a folder of its own. */
function media(cuts: Cut[], { song, songSource }: EditOptions) {
  const files = [...new Map(cuts.map((c): [string | number, string] => [clipOf(c), c.file]))];
  // The clip under the film may have no picture in it, and a song of its own may share a clip's name.
  const under = songSource || 'song';
  if (song && !files.some(([id]) => id === under)) files.push([under, song]);
  const list = files.map(([id, name], k) => ({ id, name, folder: files.findIndex(([, n]) => n === name) < k ? `clip-${k + 1}/` : '' }));
  const folderOf = (id: string | number) => list.find((f) => f.id === id)?.folder ?? '';
  return { list, folderOf, songFolder: folderOf(under), moved: list.filter((f) => f.folder).map((f) => f.folder + f.name) };
}

/** OpenTimelineIO: a video track of clips and an audio track with the song. Resolve, Avid, Premiere. */
export function toEditOTIO(cuts: Cut[], options: EditOptions): string {
  const { title, rate, duration, song } = options;
  const { folderOf, songFolder, moved } = media(cuts, options);
  const time = (s: number) => ({ OTIO_SCHEMA: 'RationalTime.1', rate, value: frames(s, rate) });
  const range = (start: number, dur: number) => ({ OTIO_SCHEMA: 'TimeRange.1', start_time: time(start), duration: time(dur) });
  const clip = (name: string, folder: string, start: number, dur: number, speed = 1) => ({
    OTIO_SCHEMA: 'Clip.2', name, source_range: range(start, dur),
    media_references: { DEFAULT_MEDIA: { OTIO_SCHEMA: 'ExternalReference.1', target_url: folder + name, available_range: null, metadata: {} } },
    active_media_reference_key: 'DEFAULT_MEDIA',
    effects: Math.abs(speed - 1) > 0.001 ? [{ OTIO_SCHEMA: 'LinearTimeWarp.1', name: 'speed', effect_name: 'LinearTimeWarp', time_scalar: speed, metadata: {} }] : [],
    markers: [], metadata: {},
  });
  const gap = (dur: number) => ({ OTIO_SCHEMA: 'Gap.1', name: '', source_range: range(0, dur), effects: [], markers: [], metadata: {} });
  const video: unknown[] = [];
  let at = 0;
  for (const c of [...cuts].sort((a, b) => a.recIn - b.recIn)) {
    if (c.recIn - at > 0.5 / rate) video.push(gap(c.recIn - at));
    // a sped-up shot keeps its source range; the warp makes it fit its slot
    video.push(clip(c.file, folderOf(clipOf(c)), c.srcIn, recLength(c) * (c.speed || 1), c.speed || 1));
    at = c.recIn + recLength(c);
  }
  const track = (name: string, kind: string, children: unknown[]) => ({ OTIO_SCHEMA: 'Track.1', name, kind, children, effects: [], markers: [], metadata: {} });
  const tracks = [track('Shots', 'Video', video)];
  if (song) tracks.push(track('Song', 'Audio', [clip(song, songFolder, 0, duration)]));
  return JSON.stringify({
    OTIO_SCHEMA: 'Timeline.1', name: title, global_start_time: time(0), metadata: { source: 'life2film.com/tools/auto-montage', ...(moved.length && { same_name_put_here_or_relink: moved }) },
    tracks: { OTIO_SCHEMA: 'Stack.1', name: 'tracks', children: tracks, effects: [], markers: [], metadata: {} },
  }, null, 2);
}

/** FCPXML 1.10: one asset per clip, the shots in the spine, the song connected under the first. */
export function toEditFCPXML(cuts: Cut[], options: EditOptions): string {
  const { title, rate, duration, song } = options;
  const nominal = Math.round(rate);
  const fractional = Math.abs(rate - nominal) > 0.001;
  const timebase = fractional ? `${nominal * 1000}` : `${nominal}`;
  const tick = fractional ? 1001 : 1;
  const t = (s: number) => `${frames(s, rate) * tick}/${timebase}s`;
  const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&${{ '<': 'lt', '>': 'gt', '&': 'amp', '"': 'quot' }[c]};`);
  const { list, songFolder, moved } = media(cuts, options);
  const longest = (id: string | number) => Math.max(...cuts.filter((c) => clipOf(c) === id).map((c) => c.srcOut)) + 1;
  // Not encodeURI: it leaves `&`, `#` and `?` alone, which break the XML and the path.
  const src = (name: string, folder: string) => `./${folder}${encodeURIComponent(name)}`;
  // AI-NOTE: a sped-up shot is written at its slot length from its in point (Final Cut plays it at
  // 1x); EDL and OTIO carry the speed. The planner rarely changes speed.
  const note = moved.length
    ? `\n<!-- Two of your clips share a name. Put the second one in the folder named here, beside this file, or relink it: ${moved.join(', ').replace(/--/g, '-%2D')} -->`
    : '';
  const assets = list.filter(({ id }) => cuts.some((c) => clipOf(c) === id)).map(({ id, name: f, folder }, k) =>
    `    <asset id="a${k + 1}" name="${esc(f)}" start="0s" duration="${t(longest(id))}" hasVideo="1" hasAudio="1" format="r1">\n      <media-rep kind="original-media" src="${src(f, folder)}"/>\n    </asset>`);
  if (song) assets.push(`    <asset id="s1" name="${esc(song)}" start="0s" duration="${t(duration)}" hasAudio="1">\n      <media-rep kind="original-media" src="${src(song, songFolder)}"/>\n    </asset>`);
  const spine = [...cuts].sort((a, b) => a.recIn - b.recIn).map((c, i) => {
    const ref = `a${list.findIndex((f) => f.id === clipOf(c)) + 1}`;
    const under = i === 0 && song ? `\n              <asset-clip ref="s1" lane="-1" offset="${t(c.srcIn)}" start="0s" duration="${t(duration)}" name="${esc(song)}"/>\n            ` : '';
    return `            <asset-clip ref="${ref}" offset="${t(c.recIn)}" start="${t(c.srcIn)}" duration="${t(recLength(c))}" name="${esc(c.file)}">${under}</asset-clip>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>${note}
<fcpxml version="1.10">
  <resources>
    <format id="r1" name="FFVideoFormat" frameDuration="${tick}/${timebase}s"/>
${assets.join('\n')}
  </resources>
  <library>
    <event name="${esc(title)}">
      <project name="${esc(title)}">
        <sequence format="r1" duration="${t(duration)}" tcStart="0s" tcFormat="NDF">
          <spine>
${spine.join('\n')}
          </spine>
        </sequence>
      </project>
    </event>
  </library>
</fcpxml>
`;
}

export function renderEdit(format: EditFormat, cuts: Cut[], options: EditOptions): string {
  return format === 'edl' ? toEditEDL(cuts, options) : format === 'otio' ? toEditOTIO(cuts, options) : toEditFCPXML(cuts, options);
}
