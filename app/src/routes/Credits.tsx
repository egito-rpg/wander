/**
 * Who made Wander. Every asset the site uses is listed here with its author, source and
 * license, so a new icon, picture, font or cursor gets its credit in the same change.
 */
import type { ReactNode } from 'react';
import { Icon, PictureSlot, useLanguage, type IconName, type MessageKey } from '@wander/ui';
import styles from './Credits.module.css';

const CC0 = { name: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' };
const OFL = { name: 'SIL Open Font License', url: 'https://openfontlicense.org' };

interface Credit {
  name: string;
  url: string;
  author: string;
  authorUrl: string;
  use: MessageKey;
  license: { name: string; url: string };
  sample: ReactNode;
}

const icons = (...names: IconName[]) => names.map((name) => <Icon key={name} name={name} size="large" />);
/** Each font's name, written in it. */
const fonts = (...names: string[]) => names.map((name) => <span key={name} style={{ fontFamily: `'${name}'` }}>{name}</span>);

const ART: Credit[] = [
  {
    name: '16-Bit RPG Icons', url: 'https://jshetler.itch.io/16-bit-rpg-icons', author: 'jshetler', authorUrl: 'https://jshetler.itch.io', use: 'credits.use.rpgIcons', license: CC0,
    sample: icons('sword', 'bow', 'shield', 'potion', 'map', 'gem', 'hat', 'fire'),
  },
  {
    name: '1-bit Pixel Icons', url: 'https://nikoichu.itch.io/pixel-icons', author: 'Nikoichu', authorUrl: 'https://nikoichu.itch.io', use: 'credits.use.pixelIcons', license: CC0,
    sample: icons('d4', 'd8', 'd10', 'd12', 'd20', 'punch', 'eye', 'crystalBall'),
  },
  {
    name: 'RPG Ability Icons', url: 'https://frosty-rabbid.itch.io/rpg-ability-icons', author: 'frosty_rabbid', authorUrl: 'https://frosty-rabbid.itch.io', use: 'credits.use.abilityIcons', license: CC0,
    sample: [1, 35, 42, 28, 70].map((picture) => <PictureSlot key={picture} picture={picture} size="row" />),
  },
  {
    name: 'Cursor Pack', url: 'https://kenney.nl/assets/cursor-pack', author: 'Kenney', authorUrl: 'https://kenney.nl', use: 'credits.use.cursors', license: CC0,
    sample: <><i className={styles.arrow} /><i className={styles.hand} /></>,
  },
];

const FONTS: Credit[] = [
  {
    name: 'Jersey', url: 'https://github.com/scfried/soft-type-jersey', author: 'Sarah Cadigan-Fried', authorUrl: 'https://github.com/scfried', use: 'credits.use.jersey', license: OFL,
    sample: fonts('Jersey 10', 'Jersey 15'),
  },
  {
    name: 'Jacquard', url: 'https://github.com/scfried/soft-type-jacquard', author: 'Sarah Cadigan-Fried', authorUrl: 'https://github.com/scfried', use: 'credits.use.jacquard', license: OFL,
    sample: fonts('Jacquard 12', 'Jacquard 24'),
  },
  {
    name: 'Noto Sans, Noto Serif', url: 'https://github.com/notofonts/latin-greek-cyrillic', author: 'Google', authorUrl: 'https://fonts.google.com/noto', use: 'credits.use.noto', license: OFL,
    sample: fonts('Noto Sans', 'Noto Serif SemiCondensed'),
  },
];

function Credits({ title, credits }: { title: string; credits: Credit[] }) {
  const { t } = useLanguage();
  return (
    <section>
      <h2>{title}</h2>
      <ul className={styles.grid}>
        {credits.map((credit) => (
          <li key={credit.name} className={styles.window}>
            <h3><a href={credit.url}>{credit.name}</a></h3>
            <p className={styles.author}>{t('credits.by')} <a href={credit.authorUrl}>{credit.author}</a></p>
            <div className={styles.sample} aria-hidden="true">{credit.sample}</div>
            <p>{t(credit.use)}</p>
            <p className={styles.license}>{t('credits.license')}: <a href={credit.license.url}>{credit.license.name}</a></p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CreditsPage() {
  const { t } = useLanguage();
  return (
    <main className={styles.page}>
      <h1>{t('credits.title')}</h1>
      <ul className={styles.grid}>
        <li className={styles.window}>
          <h3><a href="https://roger-egito.github.io">Roger Egito</a></h3>
          <p className={styles.author}>{t('credits.roger.role')}</p>
          <p>{t('credits.roger')}</p>
        </li>
        <li className={styles.window}>
          <h3><a href="https://claude.com">Claude</a></h3>
          <p className={styles.author}>{t('credits.claude.role')}</p>
          <p>{t('credits.claude')}</p>
        </li>
      </ul>
      <Credits title={t('credits.art')} credits={ART} />
      <Credits title={t('credits.fonts')} credits={FONTS} />
    </main>
  );
}
