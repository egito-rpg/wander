/**
 * The page's one tooltip. Anything with a `data-tip` gets it: with the mouse over it, with the
 * keyboard on it, or tapped on a phone. It shows the symbol inside that element too, bigger.
 *
 * A page that needs more than a name in a tooltip draws its own with the same two parts:
 * useTipTarget says what it's for, TipBox puts it there.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icons/Icon.tsx';
import type { IconName } from './icons/sheet.ts';
import styles from './Tooltip.module.css';

const GAP = 12;

/** What the mouse or the keyboard is on, as `find` sees it. Escape and scrolling let go of it. `find` must keep one identity. */
export function useTipTarget(find: (on: Element) => HTMLElement | null): HTMLElement | null {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const point = (e: Event) => setTarget(find(e.target as Element));
    const hide = () => setTarget(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    document.addEventListener('pointerover', point);
    document.addEventListener('focusin', point);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', hide, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerover', point);
      document.removeEventListener('focusin', point);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', hide, { capture: true });
    };
  }, [find]);
  return target;
}

/** Above the target, or below it when there's no room, and always inside the window. `long`: for a text to read, not a name. */
export function TipBox({ target, long, children }: { target: HTMLElement; long?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const at = target.getBoundingClientRect();
    const right = document.documentElement.clientWidth - el.offsetWidth - GAP;
    const above = at.top - el.offsetHeight - GAP;
    el.style.left = `${Math.max(GAP, Math.min(at.left + at.width / 2 - el.offsetWidth / 2, right))}px`;
    el.style.top = `${above < 4 ? at.bottom + GAP : above}px`;
  }, [target]);
  // At the end of the page, so it's over a pop-up too.
  return createPortal(<div ref={box} role="tooltip" className={styles.tip} data-long={long || undefined}>{children}</div>, document.body);
}

const withTip = (on: Element) => on.closest<HTMLElement>('[data-tip]');

export function Tooltip() {
  const target = useTipTarget(withTip);
  if (!target) return null;
  const icon = target.dataset.icon ?? target.querySelector<HTMLElement>('[data-icon]')?.dataset.icon;
  return (
    <TipBox target={target}>
      {icon && <Icon name={icon as IconName} size="large" />}
      {target.dataset.tip}
    </TipBox>
  );
}
