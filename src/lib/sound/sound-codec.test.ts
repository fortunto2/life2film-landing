import { expect, it, vi } from 'vitest';
import { noSoundEncoderError } from '../failure-text';
import { soundCodec } from './sound-codec';

/** A browser with Opus and no AAC: Chrome on Linux, when the download of ours failed. */
const can = vi.hoisted(() => ({ encode: ['opus'] }));
vi.mock('../encode', () => ({ loadMediabunny: async () => ({ getFirstEncodableAudioCodec: async (list: string[]) => list.find((c) => can.encode.includes(c)) ?? null }) }));

it('an MP4 gets AAC or a refusal, never the Opus that iPhone plays silent; a WebM gets Opus', async () => {
  await expect(soundCodec('mp4')).rejects.toThrow(noSoundEncoderError().message);
  expect(await soundCodec('webm')).toBe('opus');
  can.encode.push('aac');
  expect(await soundCodec('mp4')).toBe('aac');
});
