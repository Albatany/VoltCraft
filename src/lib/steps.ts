/** Runs a long job a few milliseconds at a time, so a slow phone keeps answering taps meanwhile. */
export async function inSteps<T>(job: Generator<void, T>): Promise<T> {
  for (;;) {
    const until = performance.now() + 6;
    let s = job.next();
    while (!s.done && performance.now() < until) s = job.next();
    if (s.done) return s.value;
    await new Promise((r) => setTimeout(r));
  }
}
