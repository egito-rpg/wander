/**
 * The tabs of Wander Data and their columns, in order. The spreadsheet's header rows
 * and the migration's output both come from here, so they can't disagree.
 *
 * Names are in English (tabs, columns, fixed values like status). The content the
 * players read stays in Portuguese, with an _en column beside it for the translation.
 *
 * Differences from the plan's data model, decided on 2026-11-22:
 *   - Stat requirements are rows in StatRequirements instead of atr1..val2, so a skill
 *     can need several stats or any one of a few (rows sharing a group).
 *   - SkillRequirements has group (alternatives share one) and required_categories,
 *     used instead of required_skill_id for "any skill with these categories".
 *   - Costs have cost_scale ("per Alvo") and a second cost, cost2_value/cost2_unit.
 *   - TraitLevels rows have their own id (FAC-01.3), so a Modifiers row can point at
 *     one level.
 *   - The PD a tier is worth is in TraitTiers (pd), not on each trait's level: a tier
 *     is always worth the same, so storing it per level could only let the two
 *     disagree. pd is what the character gets: a Complicação gives PD (Péssimo is +2),
 *     a Facilidade costs PD (Bom is -1). A trait's levels go from worst to best (most
 *     PD to least), then by tier name, so no order column is stored either.
 */
export const TABS = {
  Disciplines: ['id', 'name', 'name_en', 'color_dark', 'color_light', 'icon', 'description', 'description_en', 'source', 'status'],
  Skills: [
    'id', 'name', 'name_en', 'discipline_id', 'level', 'categories', 'cast_time',
    'cost_value', 'cost_unit', 'cost_scale', 'cost2_value', 'cost2_unit',
    'description', 'description_en', 'notes', 'inspired_by', 'stolen_from', 'source', 'status', 'edited_at', 'pos_x', 'pos_y',
  ],
  SkillRequirements: ['skill_id', 'group', 'required_skill_id', 'required_categories'],
  StatRequirements: ['skill_id', 'group', 'stat', 'value'],
  Conditions: ['id', 'name', 'name_en', 'description', 'description_en', 'rule_url', 'status'],
  Traits: ['id', 'name', 'name_en', 'notes', 'notes_en', 'inspired_by', 'stolen_from', 'source', 'status'],
  TraitLevels: ['id', 'trait_id', 'tier', 'description', 'description_en'],
  TraitLevelRequirements: ['level_id', 'group', 'required_level_id'],
  Modifiers: ['origin_id', 'stat', 'value', 'temporary'],
  Keywords: ['id', 'name_pt', 'variants_pt', 'name_en', 'variants_en', 'description_pt', 'description_en', 'url_pt', 'url_en', 'category', 'status'],
  Equipment: [
    'id', 'name', 'name_en', 'category', 'hands', 'die', 'damage_stats', 'damage_types', 'reach', 'range', 'no_levels',
    'description', 'description_en', 'notes', 'source', 'status',
  ],
  EquipmentRequirements: ['equipment_id', 'group', 'stat', 'value'],
  EquipmentCharacteristics: ['equipment_id', 'group', 'characteristic_id', 'value'],
  Characteristics: ['id', 'name', 'name_en', 'on_crit', 'points', 'points_per_value', 'description', 'description_en', 'notes', 'status'],
  Items: [
    'id', 'name', 'name_en', 'categories', 'cast_time', 'price', 'save_stat', 'dc_stat',
    'description', 'description_en', 'notes', 'inspired_by', 'stolen_from', 'source', 'status',
  ],
  Stats: ['code', 'emoji', 'abbr_pt', 'abbr_en', 'name_pt', 'name_en', 'type'],
  Translations: ['table', 'id', 'field', 'auto_en', 'manual_from'],
  CastTimes: ['name', 'name_en'],
  CostScales: ['name', 'name_en'],
  Categories: ['name', 'name_en'],
  TraitTiers: ['name', 'name_en', 'pd'],
  EquipmentCategories: ['name', 'name_en'],
  DamageTypes: ['name', 'name_en'],
  Dice: ['name', 'points', 'crit_multiplier'],
  Releases: ['version', 'notes', 'requested_at'],
  Config: ['key', 'value'],
  Validation: ['problem', 'table', 'id', 'detail'],
} as const;

export type TabName = keyof typeof TABS;
export type Row = Record<string, string | number | boolean | null>;
export type Tables = Record<TabName, Row[]>;

export const emptyTables = (): Tables => Object.fromEntries(Object.keys(TABS).map((name) => [name, []])) as unknown as Tables;

/**
 * Statuses a content row can have, from the most private to the most public. Who sees
 * each one is in visibility.ts: draft only in the Editor, alpha also for the Alpha
 * group, patreon also for Patreon supporters (after the Alpha group has tried it),
 * playtest and official for everyone. deleted is a soft delete.
 */
export const STATUS = ['draft', 'alpha', 'patreon', 'playtest', 'official', 'deleted'] as const;
export type Status = (typeof STATUS)[number];
/** Every status but deleted: what a row can be set to, or restored as. */
export type LiveStatus = Exclude<Status, 'deleted'>;
export const LIVE_STATUSES = STATUS.filter((s): s is LiveStatus => s !== 'deleted');

/** The games content can come from: Wander itself, or one it was adapted from. */
export const SOURCES = ['Wander', 'Outward', 'WWN', 'Cairn', 'OSE'] as const;

/** Resources a skill can cost. These are game terms, so they stay in Portuguese. */
export const COST_UNITS = ['Fadiga', 'Motivação', 'Ferida'] as const;
