import { describe, expect, it } from 'vitest';
import { bigMp4Message, fileShape, headSignature, refusalMessage, openVideoWebCodecs, undecodableMessage, FILE_UNREADABLE_MESSAGE } from './frames-webcodecs';

describe('fileShape', () => {
  it('names the kind of file, never the file', () => {
    const shape = fileShape({ name: 'Свадьба Маши 2024.MKV', type: 'video/x-matroska', size: 734_000_000 });
    expect(shape).toBe('type=video/x-matroska ext=mkv mb=734');
    expect(shape).not.toContain('Маши');
  });

  it('says it does not know rather than leaving a field empty', () => {
    expect(fileShape({ name: 'clip', type: '', size: 400_000 })).toBe('type=? ext=? mb=0');
  });
});

describe('headSignature', () => {
  const bytes = (s: string, prefix: number[] = []) => new Uint8Array([...prefix, ...Array.from(s, (c) => c.charCodeAt(0))]);

  it('names the MP4 brand', () => {
    expect(headSignature(bytes('ftypisom\0\0\0\0', [0, 0, 0, 0x20]))).toBe('ftyp:isom');
    expect(headSignature(bytes('ftyp3gp4', [0, 0, 0, 0x18]))).toBe('ftyp:3gp4');
  });

  it('knows Matroska/WebM, AVI and a bare moov', () => {
    expect(headSignature(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1]))).toBe('ebml');
    expect(headSignature(bytes('RIFF\0\0\0\0AVI '))).toBe('riff:AVI ');
    expect(headSignature(bytes('moov', [0, 0, 1, 0]))).toBe('box:moov');
  });

  it('tells an HTML page saved as .mp4 and an empty file apart from a codec', () => {
    expect(headSignature(bytes('<!DOCTYPE html>'))).toBe('html');
    expect(headSignature(new Uint8Array())).toBe('empty');
    expect(headSignature(new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0]))).toBe('hex:deadbeef');
  });
});

describe('refusalMessage', () => {
  it('names AVI and MPEG-PS instead of a codec nobody mentioned', () => {
    expect(headSignature(new Uint8Array([0, 0, 1, 0xba, 0x44]))).toBe('mpeg-ps');
    expect(refusalMessage('riff:AVI ', false, 379e6)).toMatch(/AVI/);
    expect(refusalMessage('mpeg-ps', false, 2813e6)).toMatch(/MPEG/);
  });

  it('says a tiny MP4 is cut off, a big unknown one stays the generic message', () => {
    expect(refusalMessage('ftyp:isom', false, 300_000)).toMatch(/under 0.5 MB/);
    expect(refusalMessage('ftyp:isom', false, 50e6)).toBe(undecodableMessage(null));
  });

  it('does not tell someone with a 4 GB MP4 to try MP4', () => {
    const msg = refusalMessage('ftyp:isom', false, 4311e6);
    expect(msg).toBe(bigMp4Message(4311e6));
    expect(msg).toMatch(/MP4 of 4\.3 GB/);
    expect(msg).not.toMatch(/Try MP4/);
    expect(refusalMessage('box:moov', false, 7314e6)).toMatch(/7\.3 GB/);
    expect(refusalMessage('ftyp:isom', false, 1.9e9)).toBe(undecodableMessage(null));
    expect(refusalMessage('riff:AVI ', false, 3175e6)).toMatch(/AVI/);
  });

  it('keeps the older cases: lost file, empty file, saved web page', () => {
    expect(refusalMessage('unreadable:NotReadableError', true, 9e6)).toBe(FILE_UNREADABLE_MESSAGE);
    expect(refusalMessage('empty', false, 0)).toMatch(/empty/);
    expect(refusalMessage('html', false, 9e4)).toMatch(/web page/);
  });
});

describe('openVideoWebCodecs', () => {
  it('a file with sound and no picture is called that, not an unknown video', async () => {
    // A tenth of a second of 8 kHz mono 16-bit silence as a WAV, named as a video.
    const bytes = new Uint8Array(44 + 1600), v = new DataView(bytes.buffer);
    const ascii = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    ascii(0, 'RIFF'); v.setUint32(4, 36 + 1600, true); ascii(8, 'WAVEfmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16_000, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); ascii(36, 'data'); v.setUint32(40, 1600, true);
    await expect(openVideoWebCodecs(new File([bytes], 'memo.mp4'))).rejects.toThrow('That file has no video track.');
  });
});
