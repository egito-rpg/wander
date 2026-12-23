/**
 * The balance points, for the Editor only (they never reach a snapshot): an equipment's
 * score next to what its requirements pay for, with each feature's cost behind it, and
 * what a characteristic is worth.
 */
import { equipmentScore, inLanguage, POINT_SETTINGS, type Characteristic, type Content, type Equipment, type HeldCharacteristic, type PointSetting } from '@wander/rules';
import { formatNumber, useLanguage, type MessageKey } from '@wander/ui';
import styles from './editor.module.css';

export const settingLabel = (key: PointSetting) => `points.setting.${key.replace('points_', '')}` as MessageKey;

export function ScoreBadge({ content, equipment }: { content: Content; equipment: Equipment }) {
  const { language, t } = useLanguage();
  const { total, budget, gap, balanced, lines, missing } = equipmentScore(content, equipment);
  const n = (value: number, signed = false) => formatNumber(value, language, signed);
  const names = (held: HeldCharacteristic[]) => held.map(({ characteristic: c, value }) =>
    `${inLanguage(content, language, { tab: 'Characteristics', id: c.id, field: 'name' }, c.name, c.name_en)}${value === null ? '' : ` ${n(value)}`}`).join(` ${t('card.or')} `);
  const isSetting = (key: string): key is PointSetting => (POINT_SETTINGS as readonly string[]).includes(key);
  return (
    <details className={styles.score} data-state={missing.length ? 'missing' : balanced ? 'balanced' : 'off'}>
      <summary>{t(missing.length ? 'points.partial' : 'points.score', { total: n(total), budget: n(budget), gap: n(gap, true) })}</summary>
      <dl>
        {lines.map((line, i) => (
          <div key={i}>
            <dt>{line.kind === 'characteristic' ? names(line.held) : line.kind === 'crit' ? t('points.line.crit', { names: names(line.held) }) : t(`points.line.${line.kind}`, { die: equipment.die, reach: equipment.reach ?? '', range: equipment.range ?? '', count: equipment.damage_types.length })}</dt>
            <dd>{n(line.points, true)}</dd>
          </div>
        ))}
        <div><dt>{t('points.total')}</dt><dd>{n(total)}</dd></div>
        <div><dt>{t('points.budget')}</dt><dd>{n(budget)}</dd></div>
      </dl>
      {missing.length > 0 && <p className={styles.problem}>{t('points.missing', { names: missing.map((m) => (isSetting(m) ? t(settingLabel(m)) : m)).join(', ') })}</p>}
    </details>
  );
}

export function WorthNote({ characteristic: { points, points_per_value, on_crit } }: { characteristic: Characteristic }) {
  const { language, t } = useLanguage();
  const amount = points === null ? '?' : `${formatNumber(points, language)}${points_per_value ? ' × X' : ''}`;
  return <p className={styles.worth}>{t(on_crit ? 'points.worthCrit' : 'points.worth', { points: amount })}</p>;
}
