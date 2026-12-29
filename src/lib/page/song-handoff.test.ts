import { expect, it } from 'vitest';
import { isFresh, takeSong } from './song-handoff';

it('a song waits one day at most', () => {
  const file = new File(['x'], 'a.mp3');
  expect(isFresh({ file, at: 0 }, 86_399_999)).toBe(true);
  expect(isFresh({ file, at: 0 }, 86_400_000)).toBe(false);
  expect(isFresh(undefined, 0)).toBe(false);
});

it('blocked storage means no song, not an error', async () => {
  expect(await takeSong()).toBeNull();
});
