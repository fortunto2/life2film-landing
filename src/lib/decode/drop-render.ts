/** After a render failed: close its decoders and its file before another run, waiting two seconds at most. Never throws. */
export async function dropRender(out: { cancel: () => Promise<void> }, pictures: ({ return: (value: void) => Promise<unknown> } | null | undefined)[]): Promise<void> {
  const closing = Promise.allSettled([...pictures.map((it) => it?.return()), Promise.resolve().then(out.cancel)]);
  await Promise.race([closing, new Promise((resolve) => setTimeout(resolve, 2000))]);
}
