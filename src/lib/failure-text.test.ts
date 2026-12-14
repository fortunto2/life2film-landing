import { describe, expect, test } from 'vitest';
import { ENCODERS_BUSY_MESSAGE, explainFailure, FORMAT_REFUSED_MESSAGE, OUT_OF_MEMORY_MESSAGE, STORAGE_FULL_MESSAGE } from './failure-text';
import { FILE_LOST_MESSAGE } from './encode';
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
  test('a full disk and a busy hardware encoder are told apart', () => {
    expect(explainFailure(err('QuotaExceededError', 'The operation failed because it would cause the application to exceed its storage quota.'))).toBe(STORAGE_FULL_MESSAGE);
    expect(explainFailure(err('QuotaExceededError', 'The system ran out of platform encoders.'))).toBe(ENCODERS_BUSY_MESSAGE);
    expect(explainFailure(err('UnknownError', 'The operation failed for an unknown transient reason (e.g. out of memory).'))).toBe(OUT_OF_MEMORY_MESSAGE);
  });
  test('errors that already speak are left alone', () => {
    expect(explainFailure(new Error('The timeline is empty.'))).toBeNull();
    expect(explainFailure(err('EncodingError', 'Decoder failure'))).toBeNull();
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
