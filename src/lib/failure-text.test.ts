import { describe, expect, test } from 'vitest';
import { DECODER_STOPPED_MESSAGE, decodeElsewhereHint, ENCODER_FAILED_MESSAGE, ENCODERS_BUSY_MESSAGE, explainFailure, withSoftwareRetry, SEEK_FAILED_MESSAGE, FORMAT_REFUSED_MESSAGE, OUT_OF_MEMORY_MESSAGE, OUT_OF_MEMORY_JOINER_MESSAGE, OUT_OF_MEMORY_SOUND_MESSAGE, OUT_OF_MEMORY_SPLITTER_MESSAGE, outOfMemoryMessage, STORAGE_FULL_MESSAGE } from './failure-text';
import { FILE_LOST_MESSAGE, STALE_PAGE_MESSAGE } from './encode';
import { failureReason, toolFailedProps } from './track';

const err = (name: string, message: string) => Object.assign(new Error(message), { name });
const lost = err('NotFoundError', 'A requested file or directory could not be found at the time an operation was processed.');

describe('explainFailure', () => {
  test('a file that went away and a format browsers cannot open get a sentence', () => {
    expect(explainFailure(lost)).toBe(FILE_LOST_MESSAGE);
    expect(explainFailure(err('UnsupportedInputFormatError', 'Input has an unsupported or unrecognizable format.'))).toBe(FORMAT_REFUSED_MESSAGE);
  });
  test('a long file the browser has no memory for gets a sentence', () => {
    expect(explainFailure(err('NotSupportedError', "Failed to construct 'AudioBuffer': createBuffer(2, 44441600, 48000) failed."))).toBe(OUT_OF_MEMORY_MESSAGE);
    expect(explainFailure(err('RangeError', 'Array buffer allocation failed'))).toBe(OUT_OF_MEMORY_MESSAGE);
    expect(explainFailure(err('RangeError', 'Invalid array length'))).toBeNull();
  });
  test('the memory sentence never sends a page to itself, and sound goes to a sound tool', () => {
    expect(outOfMemoryMessage('/tools/video-splitter/')).toBe(OUT_OF_MEMORY_SPLITTER_MESSAGE);
    expect(outOfMemoryMessage('/ru/tools/audio-joiner/')).toBe(OUT_OF_MEMORY_JOINER_MESSAGE);
    expect(outOfMemoryMessage('/tr/tools/normalize-audio/')).toBe(OUT_OF_MEMORY_SOUND_MESSAGE);
    expect(outOfMemoryMessage('/tools/audio-cutter/')).toBe(OUT_OF_MEMORY_SOUND_MESSAGE);
    expect(outOfMemoryMessage('/pt/tools/fade-video/')).toBe(OUT_OF_MEMORY_MESSAGE);
    for (const path of ['/tools/video-splitter/', '/es/tools/video-splitter/']) expect(outOfMemoryMessage(path)).not.toContain('video-splitter');
    for (const path of ['/tools/audio-cutter/', '/ru/tools/audio-joiner/']) expect(outOfMemoryMessage(path)).not.toContain('Video Splitter');
  });
  test('a full disk and a busy hardware encoder are told apart', () => {
    expect(explainFailure(err('QuotaExceededError', 'The operation failed because it would cause the application to exceed its storage quota.'))).toBe(STORAGE_FULL_MESSAGE);
    expect(explainFailure(err('QuotaExceededError', 'The system ran out of platform encoders.'))).toBe(ENCODERS_BUSY_MESSAGE);
    expect(explainFailure(err('UnknownError', 'The operation failed for an unknown transient reason (e.g. out of memory).'))).toBe(OUT_OF_MEMORY_MESSAGE);
  });
  test('a seek the decoder could not reach gets a sentence', () => {
    expect(explainFailure(err('SeekError', 'seek to 6.52s failed'))).toBe(SEEK_FAILED_MESSAGE);
    expect(explainFailure(new Error('seek to 6.52s failed'))).toBeNull();
  });
  test('errors that already speak are left alone', () => {
    expect(explainFailure(new Error('The timeline is empty.'))).toBeNull();
  });
  test('a decoder that stopped mid-file and a chunk gone after a deploy get a sentence', () => {
    expect(explainFailure(err('EncodingError', 'Decoder failure'))).toBe(DECODER_STOPPED_MESSAGE);
    expect(explainFailure(new TypeError('Importing a module script failed.'))).toBe(STALE_PAGE_MESSAGE);
    expect(explainFailure(new TypeError('error loading dynamically imported module: x'))).toBe(STALE_PAGE_MESSAGE);
    expect(explainFailure(new TypeError('Load failed'))).toBeNull();
  });
  test('a frame the decoder handed back empty or broken gets the decoder sentence', () => {
    expect(explainFailure(err('InvalidStateError', 'Buffer has no frame'))).toBe(DECODER_STOPPED_MESSAGE);
    expect(explainFailure(err('InvalidStateError', 'OffscreenCanvasRenderingContext2D.drawImage: Passed-in video frame is "broken"'))).toBe(DECODER_STOPPED_MESSAGE);
    expect(explainFailure(err('InvalidStateError', 'The object is in an invalid state.'))).toBeNull();
  });
});

describe('an encoder that stopped mid-file', () => {
  const dead = err('OperationError', 'Encoding error.');
  test('its exceptions get a sentence', () => {
    for (const message of ['Encoding error.', 'Encoding error. (Failed to initialize video encode accelerator.)', 'Encoder initialization error.', 'Encoder creation failed']) {
      expect(explainFailure(err('OperationError', message))).toBe(ENCODER_FAILED_MESSAGE);
    }
  });
  test('the render runs once more in software', async () => {
    const asked: string[] = [];
    const out = await withSoftwareRetry(async (a) => { asked.push(a); if (a !== 'prefer-software') throw dead; return 'file'; });
    expect(out).toBe('file');
    expect(asked).toEqual(['no-preference', 'prefer-software']);
  });
  test('Safari on iOS words it another way, and it is no less an encoder failure', async () => {
    const safari = err('EncodingError', 'Encoding task did not complete');
    expect(await withSoftwareRetry(async (a) => { if (a !== 'prefer-software') throw safari; return 'file'; })).toBe('file');
    expect(explainFailure(safari)).toBe(ENCODER_FAILED_MESSAGE);
  });
  test('when software fails too, the first error is reported', async () => {
    await expect(withSoftwareRetry(async (a) => { throw a === 'prefer-software' ? new Error('other') : dead; })).rejects.toBe(dead);
  });
  test('any other error is not retried', async () => {
    let runs = 0;
    await expect(withSoftwareRetry(async () => { runs++; throw lost; })).rejects.toBe(lost);
    expect(runs).toBe(1);
  });
});

describe('decodeElsewhereHint', () => {
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36';
  const safari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  const chromeIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/158.0 Mobile/15E148 Safari/604.1';
  test('a person already in a Chromium browser is not sent to Chrome', () => {
    expect(decodeElsewhereHint(chrome)).not.toMatch(/Chrome or Edge/);
    expect(decodeElsewhereHint(chrome)).toMatch(/hardware acceleration/);
  });
  test('on an iPhone no browser sends to another one: all of them are Safari inside', () => {
    const inApp = 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    for (const ua of [chromeIos, inApp]) {
      expect(decodeElsewhereHint(ua)).not.toMatch(/Chrome or Edge/);
      expect(decodeElsewhereHint(ua)).toMatch(/update iOS/i);
    }
    expect(decodeElsewhereHint(inApp)).toMatch(/in Safari itself/);
    expect(decodeElsewhereHint(chromeIos)).not.toMatch(/in Safari itself/);
  });
  test('Safari and Firefox on a computer are pointed to Chrome or Edge', () => {
    expect(decodeElsewhereHint(safari)).toBe('Chrome or Edge usually can.');
    expect(decodeElsewhereHint('')).toBe('Chrome or Edge usually can.');
  });
});

describe('toolFailedProps', () => {
  test('the reason is the sentence people read, the raw exception rides in cfg', () => {
    const p = toolFailedProps('run', lost, null);
    expect(p.reason).toBe(FILE_LOST_MESSAGE.slice(0, 160));
    expect(p.cfg).toContain('NotFoundError: A requested file');
  });
  test('cfg says whether the run read an OPFS copy or the original', () => {
    const f = new File(['x'], 'clip.mp4');
    expect(toolFailedProps('run', lost, f).cfg).toMatch(/^copy=orig /);
    expect(toolFailedProps('run', lost, null).cfg).not.toMatch(/copy=/);
    const copy = Object.defineProperty(new File(['x'], 'clip.mp4'), Symbol.for('superduper-tools.keptCopy'), { value: true });
    expect(toolFailedProps('run', lost, copy).cfg).toMatch(/^copy=opfs /);
  });
  test('an error with no sentence keeps its raw reason', () => {
    const p = toolFailedProps('run', new Error('The timeline is empty.'), null);
    expect(p.reason).toBe(failureReason(new Error('The timeline is empty.')));
  });
});
