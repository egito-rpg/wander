/**
 * Wander's own terms drawn with their symbols: tags, stats, costs, cast times, statuses and
 * disciplines. Texts come from the content in the reader's language, like everywhere else.
 */
import { Fragment } from 'react';
import { inLanguage, translateName, type Cost, type Status, type StatRequirement } from '@wander/rules';
import { useContent } from '../ContentProvider.tsx';
import { useLanguage } from '../i18n/LanguageProvider.tsx';
import { ScaledNumber } from '../ScaledNumber.tsx';
import { Icon, Together, Word, type IconSize } from './Icon.tsx';
import { disciplineIcon, iconOf, statIcon, statusIcon, TAB_ICONS } from './meanings.ts';
import styles from './GameIcons.module.css';

/** The symbol of a name Wander Data stores, if it has one. */
export function NamedIcon({ name }: { name: string }) {
  const icon = iconOf(name);
  return icon ? <Icon name={icon} size="text" tip={name} /> : null;
}

/** A skill's tag. `tabIndex`: with only symbols, the keyboard reaches its name through the tooltip. */
export function Tag({ name }: { name: string }) {
  const content = useContent();
  const { language } = useLanguage();
  const label = translateName(content, 'Categories', name, language);
  const icon = iconOf(name);
  if (!icon) return <>{label}</>;
  return <span className={styles.tag} data-tip={label} tabIndex={0}><Icon name={icon} size="large" /><Word>{label}</Word></span>;
}

export function StatIcon({ code, size = 'small', before }: { code: string; size?: IconSize; before?: boolean }) {
  const content = useContent();
  const { language } = useLanguage();
  const stat = content.stats.find((s) => s.code === code);
  const icon = statIcon(code);
  if (!stat || !icon) return null;
  return <Icon name={icon} size={size} before={before} tip={language === 'en' ? stat.name_en || stat.name_pt : stat.name_pt} />;
}

/** "ESP", hidden next to its symbol in "Só símbolos". */
export function StatAbbr({ code }: { code: string }) {
  const content = useContent();
  const { language } = useLanguage();
  const stat = content.stats.find((s) => s.code === code);
  return <Word>{stat ? (language === 'en' && stat.abbr_en) || stat.abbr_pt : code}</Word>;
}

/** "5 ESP", "(5 FÍS ou 5 TÉC) 5 INS". Each inner list is a group where any one is enough. `level`: a weapon's, which multiplies them. */
export function StatRequirements({ groups, size, level }: { groups: StatRequirement[][]; size?: IconSize; level?: number }) {
  const content = useContent();
  const { t } = useLanguage();
  return groups.map((group, g) => {
    const boxed = group.length > 1 && groups.length > 1;
    return (
      <Fragment key={g}>
        {g > 0 && ' '}{boxed && '('}
        {group.map(({ stat, value }, i) => (
          <Fragment key={i}>
            {i > 0 && ` ${t('card.or')} `}
            <Together><StatIcon code={stat} size={size} />{level ? <ScaledNumber each={value}>{value * level}</ScaledNumber> : value} <StatAbbr code={stat} /></Together>
          </Fragment>
        ))}
        {boxed && ')'}
      </Fragment>
    );
  });
}

/** "10 Fadiga", "5 Fadiga por Alvo". */
export function Costs({ costs, size }: { costs: Cost[]; size?: IconSize }) {
  const content = useContent();
  const { language, t } = useLanguage();
  return costs.map(({ value, unit, scale }, i) => {
    const icon = iconOf(unit);
    const name = (language === 'en' && content.keyword.find((k) => k.name_pt === unit)?.name_en) || unit;
    const per = scale && ` ${t('card.per', { scale: translateName(content, 'CostScales', scale, language) })}`;
    return (
      <Fragment key={i}>
        {i > 0 && ' + '}
        <Together>{value} {icon ? <><Word>{name}</Word><Icon name={icon} size={size} tip={`${t('card.cost')}: ${value} ${name}${per}`} /></> : name}</Together>
        {per}
      </Fragment>
    );
  });
}

export function CastTime({ name, size }: { name: string; size?: IconSize }) {
  const content = useContent();
  const { language, t } = useLanguage();
  const label = translateName(content, 'CastTimes', name, language);
  const icon = iconOf(name);
  return <Together>{label}{icon && <Icon name={icon} size={size} tip={`${t('card.castTime')}: ${label}`} />}</Together>;
}

/** A discipline's symbol, before its name. */
export function Crest({ id, size = 'text', name }: { id: string; size?: IconSize; name?: string }) {
  const crest = disciplineIcon(id);
  return crest ? <Icon name={crest.icon} size={size} before={size === 'text'} tip={name} /> : null;
}

export function StatusIcon({ status, before }: { status: Status; before?: boolean }) {
  const { t } = useLanguage();
  const icon = statusIcon(status);
  return icon ? <Icon name={icon} size="text" before={before} tip={t(`status.${status}`)} /> : null;
}

/** One of the Editor's tabs or views, by its ID. */
export const TabIcon = ({ id }: { id: string }) => (TAB_ICONS[id] ? <Icon name={TAB_ICONS[id]} size="large" /> : null);
