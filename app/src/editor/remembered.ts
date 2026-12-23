/** What the Editor remembers in this browser: the view, the tab, and each tab's filters. */
type Key = 'wander-editor-view' | 'wander-editor-type' | 'wander-editor-filters';

/** What was saved, or null when nothing was (or the browser keeps no storage). */
export function remembered(key: Key): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function remember(key: Key, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered, but what was picked still applies until the page closes.
  }
}
