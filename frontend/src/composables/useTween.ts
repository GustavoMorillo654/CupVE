import { ref, watch, onUnmounted, type Ref } from 'vue';
import { prefersReducedMotion } from '../utils/format';

/**
 * Returns a number that eases towards the source value whenever it changes.
 */
export function useTween(source: () => number, duration: number = 450): Ref<number> {
  const display = ref<number>(source());
  let frame = 0;

  watch(source, (target) => {
    cancelAnimationFrame(frame);
    const begin = display.value;
    if (prefersReducedMotion() || document.hidden || !Number.isFinite(begin) || !Number.isFinite(target)) {
      display.value = target;
      return;
    }
    const startedAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startedAt) / duration);
      display.value = t < 1 ? begin + (target - begin) * (1 - Math.pow(1 - t, 3)) : target;
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  });

  onUnmounted(() => cancelAnimationFrame(frame));

  return display;
}
