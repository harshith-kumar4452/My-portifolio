/**
 * After publishing, Next notes the moment on the wall clock and compares it with the running clock of its process. A
 * computer keeps correcting its wall clock, so on a server that has been up for a quarter of an hour the two are a tenth
 * of a second apart, and for just as long after publishing the old pages still count as good. A page that is made for the
 * first time in that moment would even stay wrong. Here the running clock never falls behind. Vercel has a store of its own.
 */
const running = performance.now.bind(performance), wall = Date.now;
Object.defineProperty(performance, "now", { value: () => Math.max(running(), wall() - performance.timeOrigin), configurable: true, writable: true });
