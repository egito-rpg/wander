/** Going from the big camp to the page's content. The sizes are Camp.module.css's. */

export const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Scrolls until the camp is a strip with the content under it. From further down (picking
 * another tab at the end of a long list) it goes back up to where the content starts.
 */
export function scrollToContent() {
  const camp = document.querySelector<HTMLElement>('[data-camp]')!;
  const size = (name: string) => parseFloat(getComputedStyle(camp).getPropertyValue(name));
  const strip = size('--camp-strip');
  // With less motion the camp keeps its size, so the strip is what's left of it on screen.
  const shrunk = lessMotion() ? camp.offsetHeight - strip : size('--camp-range');
  if (window.scrollY < shrunk) window.scrollTo({ top: shrunk, behavior: lessMotion() ? 'auto' : 'smooth' });
  else if (window.scrollY > shrunk + strip) window.scrollTo({ top: shrunk + strip, behavior: 'instant' });
}
