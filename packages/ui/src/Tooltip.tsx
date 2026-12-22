/**
 * The page's one tooltip. Anything with a `data-tip` gets it: with the mouse over it, with the
 * keyboard on it, or tapped on a phone. It shows the symbol inside that element too, bigger.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons/Icon.tsx';
import type { IconName } from './icons/sheet.ts';
import styles from './Tooltip.module.css';

const GAP = 12;

export function Tooltip() {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const point = (e: Event) => setTarget((e.target as Element).closest<HTMLElement>('[data-tip]'));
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
  }, []);

  // Above the target, or below it when there's no room, and always inside the window.
  useLayoutEffect(() => {
    const el = box.current;
    if (!target || !el) return;
    const at = target.getBoundingClientRect();
    const right = document.documentElement.clientWidth - el.offsetWidth - GAP;
    const above = at.top - el.offsetHeight - GAP;
    el.style.left = `${Math.max(GAP, Math.min(at.left + at.width / 2 - el.offsetWidth / 2, right))}px`;
    el.style.top = `${above < 4 ? at.bottom + GAP : above}px`;
  }, [target]);

  if (!target) return null;
  const icon = target.dataset.icon ?? target.querySelector<HTMLElement>('[data-icon]')?.dataset.icon;
  return (
    <div ref={box} role="tooltip" className={styles.tip}>
      {icon && <Icon name={icon as IconName} size="large" />}
      {target.dataset.tip}
    </div>
  );
}
