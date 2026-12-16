/** Light mode is switched off: the site is dark only. Set to true to bring back the switches and the saved choice. */
export const LIGHT_MODE_ENABLED: boolean = false;

/** Flip light/dark mode (the `light` class on <html>) and remember it, with a short crossfade where supported. */
export function toggleTheme(onChange?: (light: boolean) => void) {
  const swap = () => {
    const next = !document.documentElement.classList.contains('light');
    document.documentElement.classList.toggle('light', next);
    onChange?.(next);
    try {
      localStorage.setItem('theme', next ? 'light' : 'dark');
    } catch {}
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    doc.startViewTransition(swap);
  } else {
    swap();
  }
}
