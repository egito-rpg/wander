/**
 * One-time move from discipline IDs (FOG-03) to permanent skill IDs (HAB-0042), decided
 * 2026-12-16. Skills are numbered in the order the Skills tab has them. Every column that
 * holds a skill ID is found from the content types (the skill's child tables, reference
 * fields pointing at skills) plus the Translations rows of the Skills tab, so nothing is
 * listed by hand. The discipline counters (next_id_FOG...) go, and next_id_HAB takes over.
 *
 * Used by the dev page /dev/skill-ids on the real sheet and by the node script for the
 * local snapshot. Delete this file, its test and the page once both have run.
 */
import { CONTENT_TYPES, counterNumber, skill, type ContentType, type Field, type Row, type TabName } from '@wander/content';

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());

export interface CellEdit {
  tab: TabName;
  /** The row's position in the rows given. */
  index: number;
  column: string;
  value: string | number;
}

export interface SkillIdPlan {
  /** Old ID → new ID, in sheet order. */
  mapping: Map<string, string>;
  edits: CellEdit[];
  /** Config rows to set (added when missing) and keys to remove. */
  config: { set: Record<string, number>; remove: string[] };
  /** Skill IDs found in a column that no skill row has: left as they are, reported. */
  dangling: { tab: TabName; column: string; value: string }[];
}

/** Every column holding a skill ID, outside the Skills tab's own id column. */
export function skillIdColumns(): { tab: TabName; column: string }[] {
  const columns: { tab: TabName; column: string }[] = [];
  const walk = (tab: TabName, fields: readonly Field[], isSkill: boolean) => {
    for (const f of fields) {
      if (f.type === 'subtable') {
        if (isSkill && tab === skill.tab) columns.push({ tab: f.tab, column: f.parentKey });
        walk(f.tab, f.fields, false);
      } else if (f.type === 'reference' && f.to === skill.id) {
        columns.push({ tab, column: f.key });
      }
    }
  };
  for (const type of CONTENT_TYPES as readonly ContentType[]) walk(type.tab, type.fields, type.id === skill.id);
  return columns;
}

export function planSkillIds(tables: Partial<Record<TabName, Row[]>>): SkillIdPlan {
  if (skill.ids.kind !== 'counter') throw new Error('skills need a counter ID rule');
  const rule = skill.ids;
  const skills = tables.Skills ?? [];
  const mapping = new Map<string, string>();
  const edits: CellEdit[] = [];
  skills.forEach((row, index) => {
    const old = text(row.id);
    if (!old) return;
    if (mapping.has(old)) throw new Error(`two Skills rows have the ID ${old}: fix that first`);
    const next = `${rule.prefix}-${counterNumber(rule, mapping.size + 1)}`;
    mapping.set(old, next);
    edits.push({ tab: 'Skills', index, column: 'id', value: next });
  });
  if (skills.some((r) => text(r.id).startsWith(`${rule.prefix}-`))) throw new Error(`some skills already have ${rule.prefix} IDs: this has run already`);

  const dangling: SkillIdPlan['dangling'] = [];
  const rename = (tab: TabName, column: string, row: Row, index: number) => {
    const value = text(row[column]);
    if (!value) return;
    const next = mapping.get(value);
    if (next) edits.push({ tab, index, column, value: next });
    else dangling.push({ tab, column, value });
  };
  for (const { tab, column } of skillIdColumns()) (tables[tab] ?? []).forEach((row, i) => rename(tab, column, row, i));
  (tables.Translations ?? []).forEach((row, i) => {
    if (text(row.table) === skill.tab) rename('Translations', 'id', row, i);
  });

  const disciplines = new Set((tables.Disciplines ?? []).map((r) => text(r.id)).filter(Boolean));
  const remove = (tables.Config ?? []).map((r) => text(r.key)).filter((key) => key.startsWith('next_id_') && disciplines.has(key.slice('next_id_'.length)));
  return { mapping, edits, config: { set: { [`next_id_${rule.prefix}`]: mapping.size + 1 }, remove }, dangling };
}
