import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { filterVideo, PRESETS, filterOf } from '../video-filter';
import { blurFill } from '../blur-fill';
import { burnSubtitles } from '../subtitles';

const stop = new DOMException('Decoder error', 'EncodingError');
let failure: Error | null = stop;
let loseAudio = false;
let longClip = false;
let stall = false;
let attempts = 0;
let missing = false;
let frozen = 0;
let lost = (_: Canvas) => false;
const cleared: number[][] = [];
const video = { displayWidth: 1080, displayHeight: 2160, rotation: 90, canDecode: () => true };
/** The second the sound of the film just written ends at; the source's ends at 3 and starts at 2. */
let writtenEnds = 1;
const audio = { id: 2, computeDuration: async () => 3, getFirstTimestamp: async () => 2, isAudioTrack: () => true, codec: 'opus', canDecode: () => true };
const frames: number[][] = [];
const captions: string[] = [];
let passes = 0;
let filter = '';
class Canvas {
  constructor(public width: number, public height: number) {}
  getContext() {
    return {
      canvas: this, filter: '',
      drawImage() { if (this.filter && this.filter !== 'none') filter = this.filter; },
      fillRect() {}, getImageData: () => ({ data: [0, 0, 0, 255] }), // a filter that works
      isContextLost: () => lost(this),
      clearRect: (_x: number, _y: number, w: number, h: number) => { cleared.push([w, h]); },
      measureText: () => ({ width: 1 }), strokeText() {},
      fillText(text: string) { captions.push(text); },
    };
  }
}
class Output {
  constructor(public options: { target: { stream: WritableStream } }) {}
  addVideoTrack() {}
  start() {}
  async finalize() {
    await this.options.target.stream.getWriter().write({ position: 0, data: new Uint8Array([passes]) });
  }
  async cancel() {}
}
const library = {
  Input: class {
    constructor(private o: { source: { blob: Blob } }) {}
    getVideoTracks() { return [video]; }
    getPrimaryVideoTrack() { return video; }
    getPrimaryAudioTrack() { return this.o.source.blob === file ? audio : { ...audio, computeDuration: async () => writtenEnds }; }
    getAudioTracks() { return [this.getPrimaryAudioTrack()]; }
    getFirstTimestamp() { return 2; }
  },
  BlobSource: class { constructor(public blob: Blob) {} }, Output, Mp4OutputFormat: class {},
  StreamTarget: class { constructor(public stream: WritableStream) {} },
  Conversion: {
    init({ composable, output, audio: sound, video: picture, trim }: any) {
      passes++;
      assert.equal(sound.codec, 'aac');
      if (composable) {
        assert.equal(trim.start, 2);
        assert.equal(picture.discard, true);
      }
      return {
        isValid: true, utilizedTracks: [audio], discardedTracks: composable && loseAudio ? [{ track: audio }] : [],
        onProgress: undefined as undefined | ((p: number) => void),
        async execute() {
          if (composable) return;
          this.onProgress?.(0.8);
          picture.process({ timestamp: 0, drawWithFit() {} });
          if (failure) throw failure;
          await output.finalize();
        },
      };
    },
  },
  EncodedPacketSink: class {
    async getPacket(t: number) { return { timestamp: t, duration: 0.5 }; }
    async getNextPacket() { return null; }
    async *packets() {
      if (longClip) {
        for (let i = 0; i < 600; i++) yield { timestamp: 2 + i / 60, duration: 1 / 60 };
        return;
      }
      yield { timestamp: 2.75, duration: 0.125 };
      yield { timestamp: 2.25, duration: 0.5 };
    }
  },
  CanvasSink: class {
    constructor(track: unknown) { assert.equal(track, video); }
    async *canvasesAtTimestamps(times: number[]) {
      attempts++;
      if (!longClip && !stall) assert.deepEqual(times, [2.25, 2.75]);
      for (const t of times) {
        if (stall && t === 2.75) throw new DOMException('Decoder failure', 'EncodingError');
        yield missing ? null : { canvas: new Canvas(1080, 2160), timestamp: frozen ? t - frozen : t };
      }
    }
  },
  CanvasSource: class {
    constructor(public canvas: Canvas) {}
    add(t: number, d: number) { frames.push([t, d, this.canvas.width, this.canvas.height]); }
    close() {}
  },
};
vi.mock('../encode', () => ({
  loadMediabunny: async () => library, encodableCodec: () => 'avc', playableAudio: () => false, isFileLost: () => false,
}));
vi.mock('../source-facts', () => ({ noteInput() {}, lastSource: () => '' }));
const file = new File([], 'clip.mp4');
const filters = () => filterVideo(file, PRESETS.warm);
const text = () => burnSubtitles(file, [
  { start: 0, end: 0.1, text: 'first pass' }, { start: 0.7, end: 1, text: 'saved' },
], { position: 'bottom', size: 'm' });

for (const [name, run, w, h] of [
  ['filters', filters, 960, 1920], ['blur', () => blurFill(file, '1:1'), 1080, 1080],
  ['text', text, 960, 1920],
] as const) {
  test(name + ' replays in presentation order with sound and the original effect', async () => {
    vi.stubGlobal('OffscreenCanvas', Canvas);
    try {
      passes = frames.length = captions.length = 0;
      filter = '';
      const result = await run();
      assert.equal(passes, 2);
      assert.deepEqual(frames, [[0.25, 0.5, w, h], [0.75, 0.125, w, h]]);
      if ('shown' in result) {
        assert.equal(result.shown, 1);
        assert.deepEqual(captions, ['first pass', 'saved']);
      } else assert.equal(filter, name === 'blur' ? 'blur(4px) brightness(0.6)' : filterOf(PRESETS.warm));
    } finally { vi.unstubAllGlobals(); }
  });
}

test('a film whose sound came out shorter than its source is refused, not saved', async () => {
  vi.stubGlobal('OffscreenCanvas', Canvas);
  try {
    writtenEnds = 0.4;
    for (const run of [filters, text, () => blurFill(file, '1:1')]) await assert.rejects(run(), /clip\.mp4.*silent/);
  } finally { writtenEnds = 1; vi.unstubAllGlobals(); }
});

test('only decoder stops retry and a discarded soundtrack preserves the original error', async () => {
  vi.stubGlobal('OffscreenCanvas', Canvas);
  try {
    passes = 0;
    failure = null;
    await filters();
    failure = new DOMException('Encoding error', 'EncodingError');
    await assert.rejects(filters(), e => e === failure);
    assert.equal(passes, 3); // the video encoder failed: the whole render once more, in software
    failure = stop;
    loseAudio = true;
    await assert.rejects(filters(), e => e === stop);
    assert.equal(passes, 5);
    loseAudio = false;
    missing = true;
    await assert.rejects(filters(), e => e === stop);
    assert.equal(passes, 7);
  } finally { missing = false; failure = stop; loseAudio = false; vi.unstubAllGlobals(); }
});

test('stalled fresh decoders keep the first error without opening a player', async () => {
  const createElement = vi.fn(() => { throw new Error('unexpected player'); });
  vi.stubGlobal('document', { createElement });
  vi.stubGlobal('OffscreenCanvas', Canvas);
  try {
    stall = true;
    attempts = 0;
    await assert.rejects(filters(), e => e === stop);
    assert.equal(attempts, 2);
    assert.equal(createElement.mock.calls.length, 0);
  } finally { stall = false; vi.unstubAllGlobals(); }
});

test('retry uses the remaining 20% through the last frame', async () => {
  vi.stubGlobal('OffscreenCanvas', Canvas);
  try {
    longClip = true;
    const progress: number[] = [];
    await filterVideo(file, PRESETS.warm, p => progress.push(p));
    assert.equal(progress[0], 0.8);
    assert.ok(Math.abs(progress[1] - 0.80475) < 1e-10);
    assert.ok(progress.every((p, i) => !i || p > progress[i - 1]));
    assert.equal(progress.at(-1), 1);
  } finally { longClip = false; vi.unstubAllGlobals(); }
});

test('a decoder that repeats its last good picture to the end is not a saved film', async () => {
  vi.stubGlobal('OffscreenCanvas', Canvas);
  try {
    // A screen recording may hold two pictures a millisecond apart.
    for (frozen of [0.5, 0.001]) await assert.rejects(filters(), e => e === stop);
  } finally { frozen = 0; vi.unstubAllGlobals(); }
});

test('blur starts its second run on clean canvases, and a clean run clears nothing', async () => {
  vi.stubGlobal('OffscreenCanvas', Canvas);
  try {
    cleared.length = 0;
    failure = null;
    await blurFill(file, '1:1');
    assert.deepEqual(cleared, []);
    failure = stop;
    await blurFill(file, '1:1');
    assert.deepEqual(cleared, [[135, 135], [1080, 1080]]);
  } finally { failure = stop; vi.unstubAllGlobals(); }
});

test('any canvas lost with the graphics card is not a saved film', async () => {
  vi.stubGlobal('OffscreenCanvas', Canvas);
  const refused = async (run: () => Promise<unknown>, is: (c: Canvas) => boolean) => {
    lost = is;
    await assert.rejects(run(), e => e === stop);
  };
  try {
    // Text has one canvas; Filters two of one size; Blur the result, the source's own size and the small background.
    await refused(text, c => c.width === 960);
    await refused(filters, c => c.width === 960);
    for (const w of [135, 1080]) await refused(() => blurFill(file, '1:1'), c => c.width === w);
    await refused(() => blurFill(file, '1:1'), c => c.height === 2160);
  } finally { lost = () => false; vi.unstubAllGlobals(); }
});
