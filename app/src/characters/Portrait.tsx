/** A character's image: the part of it the player chose, and how they choose it. */
import { useRef, useState, type PointerEvent } from 'react';
import type { Picture } from '@wander/rules';
import { Icon, useLanguage } from '@wander/ui';
import { sendPicture, usePicture } from './pictures.ts';
import styles from './sheet.module.css';
import { useSheet } from './useSheet.ts';

/** How many times the frame's side the image is, across and down. The shorter side fills the frame. */
const sizeOf = ({ ratio, zoom }: Picture) => ({ across: Math.max(ratio, 1) * zoom, down: Math.max(1 / ratio, 1) * zoom });

export function Portrait({ picture }: { picture: Picture | null }) {
  const { t } = useLanguage();
  const address = usePicture(picture?.path);
  if (!picture) return <span className={`${styles.portrait} ${styles.empty}`}><Icon name="person" size="huge" /></span>;
  const { across, down } = sizeOf(picture);
  const style = address ? { backgroundImage: `url(${address})`, backgroundSize: `${across * 100}% ${down * 100}%`, backgroundPosition: `${picture.x}% ${picture.y}%` } : undefined;
  return <span className={styles.portrait} role="img" aria-label={t('character.portrait')} style={style} />;
}

/** Where the image ends up after moving it by `moved` pixels, when `room` of them are outside the frame. */
const moveBy = (now: number, moved: number, room: number) => (room > 0 ? Math.min(100, Math.max(0, now - (moved / room) * 100)) : 50);

export function PicturePicker() {
  const { id, sheet: { picture }, set } = useSheet();
  const { t } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const [state, setState] = useState<'sending' | 'bad' | null>(null);

  const send = async (file?: File) => {
    if (!file) return;
    setState('sending');
    try {
      const sent = await sendPicture(id, file);
      set((next) => { next.picture = { ...sent, zoom: 1, x: 50, y: 50 }; });
      setState(null);
    } catch {
      setState('bad');
    }
  };
  const drag = (e: PointerEvent) => {
    if (!picture || !e.buttons) return;
    const side = box.current!.clientWidth;
    const { across, down } = sizeOf(picture);
    const { movementX, movementY } = e;
    set(({ picture: next }) => { if (next) Object.assign(next, { x: moveBy(next.x, movementX, side * (across - 1)), y: moveBy(next.y, movementY, side * (down - 1)) }); });
  };
  return (
    <div className={styles.picker}>
      <div
        ref={box} className={styles.pickerBox} data-over={over || undefined} data-movable={picture ? true : undefined}
        onPointerDown={(e) => picture && box.current!.setPointerCapture(e.pointerId)} onPointerMove={drag}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void send(e.dataTransfer.files[0]); }}
      >
        <Portrait picture={picture} />
      </div>
      {picture && <label className={styles.zoom}>{t('character.zoom')}<input type="range" min="1" max="4" step="0.01" value={picture.zoom} onChange={(e) => set(({ picture: next }) => { if (next) next.zoom = Number(e.target.value); })} /></label>}
      <label className={styles.button}>
        <Icon name="picture" />{t(state === 'sending' ? 'character.sendingPicture' : picture ? 'character.changePicture' : 'character.sendPicture')}
        <input type="file" accept="image/*" disabled={state === 'sending'} onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {state === 'bad' && <p className={styles.needs} role="alert">{t('character.badPicture')}</p>}
    </div>
  );
}
