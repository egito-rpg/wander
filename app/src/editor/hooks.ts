/**
 * Small hooks for keeping the Editor fast while typing.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * The value, once it has stopped changing for `ms`: typing updates the input at once,
 * and heavy work that reads the settled value (validating the sheet, rebuilding the
 * preview) runs once per pause instead of once per letter. When `sameKey` says the new
 * value is a different thing altogether (another row, another type), it passes through
 * immediately, so nothing ever shows the previous row's result.
 */
export function useSettled<T>(value: T, ms: number, sameKey: (a: T, b: T) => boolean): T {
  const [settled, setSettled] = useState(value);
  const current = useRef(settled);
  current.current = settled;
  useEffect(() => {
    if (!sameKey(current.current, value)) {
      setSettled(value);
      return;
    }
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms, sameKey]);
  return sameKey(settled, value) ? settled : value;
}

/** Keeps the height of `inner` in a CSS variable of `outer`, for styles that make room for it. */
export function useHeightVariable(inner: RefObject<HTMLElement | null>, outer: RefObject<HTMLElement | null>, name: `--${string}`) {
  // A layout effect stops watching in the same step that takes the elements off the page.
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => outer.current!.style.setProperty(name, `${inner.current!.offsetHeight}px`));
    watch.observe(inner.current!);
    return () => watch.disconnect();
  }, [inner, outer, name]);
}

/**
 * A function that keeps one identity across renders but always runs the latest code,
 * so passing it to a memoized child doesn't re-render that child on every keystroke.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const latest = useRef(fn);
  latest.current = fn;
  return useCallback((...args: A) => latest.current(...args), []);
}
