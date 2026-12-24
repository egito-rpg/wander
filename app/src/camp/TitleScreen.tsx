/** A game's title screen: the camp fills the window, with one small window in its sky (Camp.module.css makes the room). */
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@wander/ui';
import styles from './TitleScreen.module.css';

export const TitleScreen = ({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: ReactNode }) => (
  <main className={styles.screen} data-title-screen>
    <section className={styles.window}>
      <Icon name={icon} size="huge" />
      <h1>{title}</h1>
      <hr />
      <p>{text}</p>
      {children}
    </section>
  </main>
);
