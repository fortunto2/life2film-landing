/**
 * The renderers of the creative tools up to where the browser takes over: what they ask mediabunny for and
 * what they say when a file does not open. mediabunny and the decoders are stand-ins (vitest has no WebCodecs).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { autoMontage, pickSong } from '../auto-montage';
import { blurFill } from '../blur-fill';
import * as encode from '../encode';
import { makeHolidayVideo } from '../holiday-video-maker';
import { collage, splitScreen } from '../split-screen';
import { PRESETS, filterVideo } from '../video-filter';
import { addWatermark } from '../watermark';

vi.mock('../encode', async (actual) => ({ ...(await actual<typeof encode>()), loadMediabunny: vi.fn(), encodableCodec: async () => 'avc' }));
/** Files the stand-in decoders refuse, by name; silent ones are files without a sound track. */
const broken = vi.hoisted(() => new Set<string>());
vi.mock('../audio-io', () => ({
  decodeAnyAudio: async (file: File) => { if (broken.has(file.name)) throw new Error('decode'); return { duration: 4 }; },
}));
vi.mock('../photo', () => ({ openPhoto: async (file: File) => { throw new Error(`${file.name}: this photo does not open.`); } }));
vi.mock('../engine', () => ({ loadEngine: async () => ({ detect_beats: () => '{"beats":[1,2,3],"bpm":60}' }) }));
/** What the montage planner was asked, and what the renderer was given. */
const montage = vi.hoisted(() => ({ asked: null as null | { beats: number[]; target_duration: number }, rendered: null as null | { song?: File | null } }));
vi.mock('/wasm/montage/va_wasm.js', () => ({
  default: async () => {}, detect_beats: () => '{"beats":[1,2,3],"bpm":60}',
  beat_sync_timeline: (input: string) => {
    montage.asked = JSON.parse(input);
    return JSON.stringify({ shots: [{ trim_start: 0, trim_end: 1, output_start: 0, speed: 1, segment_id: 0, source_id: 2, source_file: 'clip-2' }], total_duration: 1 });
  },
}));
vi.mock('../render-shots', () => ({ renderShots: async (_opened: unknown, _shots: unknown, o: { song?: File | null }) => { montage.rendered = o; return { blob: new Blob(['film']) }; } }));

class FakeAudioContext { async close() {} }
class FakeOfflineContext {
  destination = {};
  createBufferSource() { return { connect() {}, start() {} }; }
  async startRendering() { return { getChannelData: () => new Float32Array(1) }; }
}

/** A mediabunny whose files hold no picture at all when `broken` names them. */
function fakeMediabunny() {
  vi.mocked(encode.loadMediabunny).mockResolvedValue({
    BlobSource: class { constructor(readonly file: File) {} },
    Input: class {
      private readonly file: File;
      constructor(o: { source: { file: File } }) { this.file = o.source.file; }
      async getPrimaryVideoTrack() { return broken.has(this.file.name) ? null : { displayWidth: 64, displayHeight: 36, canDecode: async () => true, getCodecParameterString: async () => 'avc1' }; }
      async getPrimaryAudioTrack() { return /silent/.test(this.file.name) ? null : { codec: 'aac', canDecode: async () => false }; }
      async computeDuration() { return 4; }
    },
    CanvasSink: class { async *canvasesAtTimestamps() {} },
  } as never);
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal('OfflineAudioContext', FakeOfflineContext);
}

afterEach(() => { vi.unstubAllGlobals(); broken.clear(); });

const file = (name: string, type = 'video/mp4') => new File(['x'], name, { type });
const failure = (work: Promise<unknown>) => work.then(() => { throw new Error('it did not fail'); }, (e: Error & { fileNames?: string[] }) => e);

describe('an error that names a picked file carries the name as fileNames, which track.ts takes out', () => {
  const holiday = { title: '', end: '', shape: 'auto' as const, songIsOurs: true };
  it.each<[string, string, () => Promise<unknown>]>([
    ['split screen', 'b.mov', () => splitScreen(file('a.mov'), file('b.mov'), 'side', 'a')],
    ['collage', 'c.mov', () => collage([file('a.mov'), file('b.mov'), file('c.mov')])],
    ['auto montage, a clip', 'b.mov', () => autoMontage([file('a.mov'), file('b.mov')], file('s.mp3'), 15, 'auto', () => {})],
    ['auto montage, the song', 's.mp3', () => autoMontage([file('a.mov')], file('s.mp3'), 15, 'auto', () => {})],
    ['holiday film, a clip', 'b.mov', () => makeHolidayVideo([file('a.mov'), file('b.mov')], file('s.mp3'), holiday)],
    ['holiday film, a photo', 'b.jpg', () => makeHolidayVideo([file('a.mov'), file('b.jpg', 'image/jpeg')], file('s.mp3'), holiday)],
    ['holiday film, the song', 's.mp3', () => makeHolidayVideo([file('a.mov')], file('s.mp3'), holiday)],
    ['logo', 'logo.png', () => addWatermark(file('a.mov'), file('logo.png', 'image/png'), { corner: 'br', size: 0.2, opacity: 1 })],
  ])('%s', async (_, name, run) => {
    fakeMediabunny();
    vi.stubGlobal('createImageBitmap', async () => { throw new Error('no'); });
    broken.add(name);
    const error = await failure(run());
    expect(error.message).toContain(name);
    expect(error.fileNames).toEqual([name]);
  });
});

describe.each<[string, () => Promise<Blob>]>([
  ['logo', () => addWatermark(file('a.webm', 'video/webm'), file('logo.png', 'image/png'), { corner: 'br', size: 0.2, opacity: 1 })],
  ['filters', () => filterVideo(file('a.webm', 'video/webm'), PRESETS.bw)],
  ['blur fill', () => blurFill(file('a.webm', 'video/webm'), '9:16')],
])('the sound of a video redrawn into an MP4: %s', (_, render) => {
  /** What the conversion is asked to do with a track in `codec`, and how the render ends when it discards the tracks `discarded`. */
  const soundOf = async (codec: string | null, { canDecode = true, discarded = [] as number[] } = {}) => {
    const init = vi.fn(async (_options: { audio?: any }) => ({ isValid: true, discardedTracks: discarded.map((id) => ({ track: { id } })), execute: async () => {} }));
    vi.mocked(encode.loadMediabunny).mockResolvedValue({
      Input: class {
        async getPrimaryVideoTrack() { return { id: 1, displayWidth: 640, displayHeight: 360, canDecode: async () => true }; }
        async getPrimaryAudioTrack() { return { id: 2, codec, canDecode: async () => canDecode }; }
      },
      BlobSource: class {}, Output: class {}, StreamTarget: class {}, Mp4OutputFormat: class {},
      Conversion: { init },
    } as never);
    vi.stubGlobal('OffscreenCanvas', class { getContext() { return {}; } });
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }));
    const { message } = await failure(render()); // the stand-in writes nothing, so every render ends in an error
    return { audio: init.mock.calls[0][0].audio, message };
  };

  it('turns Opus and Vorbis, which iPhone and QuickTime leave silent, into AAC and copies the rest', async () => {
    for (const id of [2, 3]) expect((await soundOf('opus')).audio({ id })).toMatchObject({ codec: 'aac' });
    for (const id of [2, 3]) expect((await soundOf('vorbis')).audio({ id })).toMatchObject({ codec: 'aac' });
    expect((await soundOf('aac')).audio).toBeUndefined();
    expect((await soundOf('mp3')).audio).toBeUndefined();
  });
  it('copies sound this browser cannot decode instead of dropping it', async () => {
    expect((await soundOf('ac3', { canDecode: false })).audio).toBeUndefined();
  });
  it('refuses to save a silent film when the sound was discarded, not when a second track was', async () => {
    expect((await soundOf(null, { canDecode: false, discarded: [2] })).message).toMatch(/silent/);
    expect((await soundOf('aac', { discarded: [3] })).message).toBe('Nothing was written.');
  });
});

describe('auto montage without a song', () => {
  const clips = (...names: string[]) => names.map((name, i) => new File([new Uint8Array(i + 1)], name, { type: 'video/mp4' }));
  /** As the page calls it: `pickSong` offers the largest clip. */
  const make = (files: File[]) => { fakeMediabunny(); const { clips: used, song } = pickSong(files, null); return autoMontage(used, song!, 15, 'auto', () => {}); };

  it('takes the sound of the largest clip that has any, and the edit names the clip the shot was cut from', async () => {
    const files = clips('small.mp4', 'large.mp4', 'silent-drone.mp4');
    const result = await make(files);
    expect(result.song).toBe(files[1]);
    expect(montage.rendered!.song).toBe(files[1]);
    expect(result.cuts.map((c) => c.file)).toEqual(['large.mp4']);
  });
  it('cuts silent clips to even beats, as long as was asked', async () => {
    const result = await make(clips('silent-a.mp4', 'silent-b.mp4'));
    expect(result.song).toBeNull();
    expect(montage.rendered!.song).toBeNull();
    expect(montage.asked!.target_duration).toBe(15);
    expect(montage.asked!.beats.slice(0, 3)).toEqual([0, 0.5, 1]);
    expect(montage.asked!.beats.at(-1)).toBe(15);
  });
});
