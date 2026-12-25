// Timed changes, driven by the main loop: await tween(0.5, k => ...) runs k from 0 to 1 over half a second
const running = new Set();
export const tween = (seconds, f) => new Promise(done => { running.add({ t: 0, seconds, f, done }); f?.(0); });
export function tick(dt) { for (const a of [...running]) { a.t += dt; const k = a.seconds > 0 ? Math.min(1, a.t / a.seconds) : 1; a.f?.(k); if (k === 1) { running.delete(a); a.done(); } } }
export const ease = k => k * k * (3 - 2 * k);
