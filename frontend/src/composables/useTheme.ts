import { ref, nextTick } from 'vue';
import { prefersReducedMotion } from '../utils/format';
import { syncNativeStatusBar } from '../utils/native';

const isDark = ref<boolean>(
  typeof document === 'undefined' || !document.documentElement.classList.contains('light')
);

if (typeof document !== 'undefined') {
  void syncNativeStatusBar(isDark.value);
}

const applyTheme = (dark: boolean): void => {
  isDark.value = dark;
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.classList.toggle('light', !dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#030712' : '#f8fafc');
  void syncNativeStatusBar(dark);
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
    // Storage unavailable: the choice just won't persist.
  }
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => Promise<void> | void) => { ready: Promise<void> };
};

export function useTheme() {
  /**
   * Toggles the theme, revealing the new one in a circle growing from the click point
   * where the View Transitions API is available.
   */
  const toggleTheme = (event?: MouseEvent): void => {
    const next = !isDark.value;
    const doc = document as ViewTransitionDocument;
    if (!doc.startViewTransition || prefersReducedMotion()) {
      applyTheme(next);
      return;
    }

    const x = event?.clientX || window.innerWidth / 2;
    const y = event?.clientY || 0;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    const transition = doc.startViewTransition(() => {
      applyTheme(next);
      return nextTick();
    });
    transition.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 450, easing: 'ease-out', pseudoElement: '::view-transition-new(root)' }
        );
      })
      .catch(() => undefined);
  };

  return { isDark, toggleTheme };
}
