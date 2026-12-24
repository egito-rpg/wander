/** Pieces every part of the sheet uses. */
import { useEffect, useRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, statIcon, useLanguage, type IconName, type IconSize } from '@wander/ui';
import styles from './sheet.module.css';
import type { View } from './useSheet.ts';

/** An attribute's or resource's symbol, for beside its name. */
export const StatIcon = ({ code, size }: { code: string; size?: IconSize }) => <Icon name={statIcon(code)!} size={size} />;

export const Button = ({ icon, main, children, ...props }: { icon?: IconName; main?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...props} className={`${styles.button} ${main ? styles.main : ''}`}>{icon && <Icon name={icon} />}{children}</button>
);

/**
 * A place to fill: what's in it, or a plus. Either way it opens the pop-up to choose. What's in it can have
 * keywords to open, and a button can't hold buttons, so its own button is behind everything else.
 */
export function Place({ label, name, bad, className = '', onClick, children }: {
  label: string;
  /** What's in it. */
  name?: string;
  bad?: boolean;
  className?: string;
  onClick: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const own = useRef<HTMLButtonElement>(null);
  if (!name) return <button type="button" className={styles.place} data-place data-empty onClick={onClick}><b aria-hidden>+</b><span>{label}</span></button>;
  const open = (e: MouseEvent<HTMLElement>) => {
    const on = e.target as Element;
    const button = on.closest('button');
    // A keyword's text is drawn at the end of the page, but React still says its clicks happened in here.
    if (!e.currentTarget.contains(on) || (button && button !== own.current)) return;
    own.current!.focus({ preventScroll: true });
    onClick();
  };
  return (
    <div className={`${styles.place} ${className}`} data-bad={bad || undefined} onClick={open}>
      <button ref={own} type="button" className={styles.open} data-place aria-label={t('character.change', { name })} />
      {children}
    </div>
  );
}

/** One thing as a card: its picture, its name, its numbers, then all of its text. */
export const Card = ({ picture, name, facts, children }: { picture: ReactNode; name: string; facts?: ReactNode; children: ReactNode }) => (
  <>
    <div className={styles.cardHead}>{picture}<div><strong>{name}</strong>{facts && <div className={styles.facts}>{facts}</div>}</div></div>
    <div className={styles.cardText}>{children}</div>
  </>
);

/** A part of the sheet: its name, what's left to spend on it, and whether it shows as a list or as cards. */
export function Part({ id, title, left, inside, view, onView, className = '', children }: {
  id?: string;
  title: string;
  left?: ReactNode;
  /** In a window that has more than this. */
  inside?: boolean;
  view?: View;
  onView?: (to: View) => void;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const views = [['list', t('character.asList')], ['cards', t('character.asCards')]] as const;
  return (
    <section id={id} className={`${inside ? '' : styles.window} ${styles.part} ${className}`} data-view={view}>
      <header>
        <h2>{title}</h2>
        {left}
        {onView && (
          <div className={styles.views} role="group" aria-label={t('character.viewAs', { part: title })}>
            {views.map(([to, name]) => <button key={to} type="button" aria-label={name} data-tip={name} aria-pressed={view === to} onClick={() => onView(to)}><Icon name={to} /></button>)}
          </div>
        )}
      </header>
      {children}
    </section>
  );
}

/** Over the sheet, which can't be used until it closes. Not a <dialog>: keyword texts open at the end of the page, and would be under it. */
export function Popup({ title, left, onClose, children }: { title: string; left?: ReactNode; onClose: () => void; children: ReactNode }) {
  const { t } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const root = document.getElementById('root')!;
    const from = document.activeElement as HTMLElement | null;
    // Escape closes an open keyword text first.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[data-radix-popper-content-wrapper]')) close.current(); };
    root.inert = true;
    document.documentElement.dataset.popup = '';
    document.addEventListener('keydown', onKey, true);
    box.current!.focus();
    return () => {
      root.inert = false;
      delete document.documentElement.dataset.popup;
      document.removeEventListener('keydown', onKey, true);
      from?.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div className={`${styles.page} ${styles.veil}`} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className={`${styles.window} ${styles.popup}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header><h2>{title}</h2>{left}<button type="button" className={styles.close} aria-label={t('character.close')} onClick={onClose}>×</button></header>
        {children}
      </div>
    </div>,
    document.body,
  );
}
