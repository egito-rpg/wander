/**
 * The content types the Editor manages (the plan's initial registry). Creatures
 * come later the same way: a tab in schema.ts and an entry here.
 */
import { defineContentType, label, type Field } from './define.ts';
import { COST_UNITS, SOURCES, STATUS } from './schema.ts';

// Shared fields keep their literal types (`as const`), so entity.ts can read each one's
// key and options. `satisfies Field` still checks them against the field shapes.
const status = { key: 'status', type: 'enum', options: STATUS, required: true, label: label('Status', 'Status') } as const satisfies Field;
const source = { key: 'source', type: 'enum', options: SOURCES, required: true, label: label('Fonte', 'Source') } as const satisfies Field;
const name = { key: 'name', type: 'text', required: true, unique: true, translatable: true, label: label('Nome', 'Name') } as const satisfies Field;
const inspiredBy = { key: 'inspired_by', type: 'text', designer: true, label: label('Inspirado em', 'Inspired by') } as const satisfies Field;
const stolenFrom = { key: 'stolen_from', type: 'text', designer: true, label: label('Roubado de', 'Stolen from') } as const satisfies Field;
const description = (recommended = true) =>
  ({ key: 'description', type: 'richtext', minLength: 4, recommended, translatable: true, label: label('Descrição', 'Description') }) as const satisfies Field;
const modifiers = { key: 'modifiers', type: 'modifiers', label: label('Modificadores', 'Modifiers') } as const satisfies Field;

export const discipline = defineContentType({
  id: 'discipline',
  tab: 'Disciplines',
  label: { singular: label('Disciplina', 'Discipline'), plural: label('Disciplinas', 'Disciplines') },
  ids: { kind: 'manual', pattern: /^[A-Z]{3}$/ },
  nameKey: 'name',
  listColumns: ['source', 'status'],
  fields: [
    name,
    { key: 'color_dark', type: 'color', label: label('Cor (tema escuro)', 'Color (dark theme)') },
    { key: 'color_light', type: 'color', label: label('Cor (tema claro)', 'Color (light theme)') },
    { key: 'icon', type: 'text', label: label('Ícone', 'Icon') },
    description(false),
    source,
    status,
  ],
});

export const skill = defineContentType({
  id: 'skill',
  tab: 'Skills',
  label: { singular: label('Habilidade', 'Skill'), plural: label('Habilidades', 'Skills') },
  // One counter for every skill (HAB-0042): the ID never says the discipline or the
  // source, so moving a skill or adapting a borrowed one never strands it on a code.
  ids: { kind: 'counter', prefix: 'HAB', digits: 4 },
  nameKey: 'name',
  listColumns: ['discipline_id', 'level', 'status'],
  keywordSource: true,
  fields: [
    name,
    { key: 'discipline_id', type: 'reference', to: 'discipline', required: true, label: label('Disciplina', 'Discipline') },
    { key: 'level', type: 'number', integer: true, min: 1, required: true, label: label('Nível', 'Level') },
    {
      key: 'stat_requirements', type: 'subtable', tab: 'StatRequirements', parentKey: 'skill_id',
      label: label('Requisitos de atributo', 'Stat requirements'),
      fields: [
        { key: 'group', type: 'number', integer: true, min: 1, required: true, label: label('Grupo', 'Group') },
        { key: 'stat', type: 'enum', options: { tab: 'Stats', column: 'code' }, required: true, label: label('Atributo', 'Stat') },
        { key: 'value', type: 'number', integer: true, required: true, label: label('Valor', 'Value') },
      ],
    },
    {
      key: 'skill_requirements', type: 'subtable', tab: 'SkillRequirements', parentKey: 'skill_id',
      label: label('Requisitos de habilidade', 'Skill requirements'),
      oneOf: ['required_skill_id', 'required_categories'],
      fields: [
        { key: 'group', type: 'number', integer: true, min: 1, required: true, label: label('Grupo', 'Group') },
        { key: 'required_skill_id', type: 'reference', to: 'skill', label: label('Habilidade', 'Skill') },
        { key: 'required_categories', type: 'tags', options: { tab: 'Categories', column: 'name' }, label: label('Qualquer uma com as categorias', 'Any with the categories') },
      ],
    },
    { key: 'categories', type: 'tags', options: { tab: 'Categories', column: 'name' }, label: label('Categorias', 'Categories') },
    { key: 'cast_time', type: 'enum', options: { tab: 'CastTimes', column: 'name' }, label: label('Tempo de conjuração', 'Cast time') },
    { key: 'cost_value', type: 'number', min: 0, label: label('Custo', 'Cost') },
    { key: 'cost_unit', type: 'enum', options: COST_UNITS, label: label('Unidade do custo', 'Cost unit') },
    { key: 'cost_scale', type: 'enum', options: { tab: 'CostScales', column: 'name' }, label: label('Custo por', 'Cost per') },
    { key: 'cost2_value', type: 'number', min: 0, label: label('Segundo custo', 'Second cost') },
    { key: 'cost2_unit', type: 'enum', options: COST_UNITS, label: label('Unidade do segundo custo', 'Second cost unit') },
    description(),
    { key: 'notes', type: 'richtext', designer: true, label: label('Notas', 'Notes') },
    inspiredBy,
    stolenFrom,
    source,
    status,
    { key: 'edited_at', type: 'text', system: true, label: label('Editado em', 'Edited at') },
    { key: 'pos_x', type: 'number', system: true, label: label('Posição X', 'Position X') },
    { key: 'pos_y', type: 'number', system: true, label: label('Posição Y', 'Position Y') },
  ],
});

export const condition = defineContentType({
  id: 'condition',
  tab: 'Conditions',
  label: { singular: label('Condição', 'Condition'), plural: label('Condições', 'Conditions') },
  ids: { kind: 'counter', prefix: 'CON' },
  nameKey: 'name',
  listColumns: ['status'],
  keywordSource: true,
  fields: [
    name,
    description(),
    { key: 'rule_url', type: 'url', label: label('Link nas regras', 'Rules link') },
    status,
    modifiers,
  ],
});

export const trait = defineContentType({
  id: 'trait',
  tab: 'Traits',
  label: { singular: label('Facilidade ou Complicação', 'Trait'), plural: label('Facilidades e Complicações', 'Traits') },
  ids: { kind: 'counter', prefix: 'FAC' },
  nameKey: 'name',
  listColumns: ['source', 'status'],
  fields: [
    name,
    { key: 'notes', type: 'richtext', translatable: true, designer: true, label: label('Notas', 'Notes') },
    inspiredBy,
    stolenFrom,
    source,
    status,
    {
      key: 'levels', type: 'subtable', tab: 'TraitLevels', parentKey: 'trait_id', childIds: true,
      label: label('Níveis', 'Levels'),
      fields: [
        { key: 'tier', type: 'enum', options: { tab: 'TraitTiers', column: 'name' }, required: true, label: label('Nível', 'Tier') },
        {
          // Equipping a level equips what it requires too, so these may form cycles
          // (Mau-Cheiro Ruim and Bom require each other). Rows sharing a group are
          // alternatives.
          key: 'requirements', type: 'subtable', tab: 'TraitLevelRequirements', parentKey: 'level_id',
          label: label('Requisitos', 'Requirements'),
          fields: [
            { key: 'group', type: 'number', integer: true, min: 1, required: true, label: label('Grupo', 'Group') },
            { key: 'required_level_id', type: 'reference', to: { tab: 'TraitLevels', label: label('nível', 'trait level') }, required: true, label: label('Nível', 'Level') },
          ],
        },
        description(),
        modifiers,
      ],
    },
  ],
});

export const keyword = defineContentType({
  id: 'keyword',
  tab: 'Keywords',
  label: { singular: label('Palavra-chave', 'Keyword'), plural: label('Palavras-chave', 'Keywords') },
  ids: { kind: 'counter', prefix: 'PCH' },
  nameKey: 'name_pt',
  listColumns: ['status'],
  fields: [
    { key: 'name_pt', type: 'text', required: true, unique: true, translatable: { en: 'name_en' }, label: label('Nome', 'Name') },
    { key: 'variants_pt', type: 'tags', label: label('Variantes (separadas por vírgula)', 'Variants (comma-separated)') },
    { key: 'variants_en', type: 'tags', label: label('Variantes em inglês', 'English variants') },
    { key: 'description_pt', type: 'richtext', minLength: 4, recommended: true, translatable: { en: 'description_en' }, label: label('Descrição', 'Description') },
    { key: 'url_pt', type: 'url', recommended: true, label: label('Link nas regras', 'Rules link') },
    { key: 'url_en', type: 'url', label: label('Link nas regras em inglês', 'English rules link') },
    { key: 'category', type: 'text', label: label('Categoria', 'Category') },
    status,
  ],
});

/**
 * A weapon, shield or Veste. Its numbers are the ones it has at level 1: requirements, the
 * die and any number its texts mark (see splitNumbers in @wander/rules) multiply by its level.
 */
export const equipment = defineContentType({
  id: 'equipment',
  tab: 'Equipment',
  label: { singular: label('Equipamento', 'Equipment'), plural: label('Equipamentos', 'Equipment') },
  ids: { kind: 'counter', prefix: 'EQP', digits: 3 },
  nameKey: 'name',
  listColumns: ['status'],
  fields: [
    name,
    { key: 'category', type: 'enum', options: { tab: 'EquipmentCategories', column: 'name' }, required: true, label: label('Categoria', 'Category') },
    {
      key: 'stat_requirements', type: 'subtable', tab: 'EquipmentRequirements', parentKey: 'equipment_id',
      label: label('Requisitos de atributo (nível 1)', 'Stat requirements (level 1)'),
      fields: [
        { key: 'group', type: 'number', integer: true, min: 1, required: true, label: label('Grupo', 'Group') },
        { key: 'stat', type: 'enum', options: { tab: 'Stats', column: 'code' }, required: true, label: label('Atributo', 'Stat') },
        { key: 'value', type: 'number', integer: true, required: true, label: label('Valor', 'Value') },
      ],
    },
    { key: 'die', type: 'enum', options: { tab: 'Dice', column: 'name' }, label: label('Dado de Dano', 'Damage die') },
    { key: 'hands', type: 'number', integer: true, min: 1, label: label('Mãos', 'Hands') },
    { key: 'damage_stats', type: 'tags', options: { tab: 'Stats', column: 'code' }, label: label('Atributo do Dano (um deles)', 'Damage stat (one of them)') },
    { key: 'damage_types', type: 'tags', options: { tab: 'DamageTypes', column: 'name' }, label: label('Tipos de Dano', 'Damage types') },
    { key: 'reach', type: 'number', integer: true, min: 1, label: label('Alcance Corpo-a-corpo', 'Melee reach') },
    { key: 'range', type: 'number', integer: true, min: 1, label: label('Alcance à Distância', 'Range') },
    { key: 'no_levels', type: 'boolean', label: label('Não tem níveis', 'Has no levels') },
    {
      // Rows sharing a group are alternatives: on a crit, the attacker picks one.
      key: 'characteristics', type: 'subtable', tab: 'EquipmentCharacteristics', parentKey: 'equipment_id',
      label: label('Características', 'Characteristics'),
      addLabel: label('Outra característica (e)', 'Another characteristic (and)'),
      fields: [
        { key: 'group', type: 'number', integer: true, min: 1, required: true, label: label('Grupo', 'Group') },
        { key: 'characteristic_id', type: 'reference', to: 'characteristic', required: true, label: label('Característica', 'Characteristic') },
        { key: 'value', type: 'number', label: label('Valor de X', 'Value of X') },
      ],
    },
    description(false),
    { key: 'notes', type: 'richtext', designer: true, label: label('Notas', 'Notes') },
    source,
    status,
  ],
});

/** What a weapon can do besides damage, written once and picked by every weapon that has it. */
export const characteristic = defineContentType({
  id: 'characteristic',
  tab: 'Characteristics',
  label: { singular: label('Característica', 'Characteristic'), plural: label('Características', 'Characteristics') },
  ids: { kind: 'counter', prefix: 'CAR', digits: 3 },
  nameKey: 'name',
  listColumns: ['status'],
  fields: [
    name,
    { key: 'on_crit', type: 'boolean', label: label('Acontece em um Acerto Crítico', 'Happens on a Critical Hit') },
    { key: 'points', type: 'number', secret: true, label: label('Pontos (no crítico, o tamanho do efeito)', 'Points (on a crit, the size of the effect)') },
    { key: 'points_per_value', type: 'boolean', secret: true, label: label('Pontos multiplicam pelo X', 'Points multiply by X') },
    description(),
    { key: 'notes', type: 'richtext', designer: true, label: label('Notas', 'Notes') },
    status,
  ],
});

/**
 * A consumable: a potion, a bomb, a trap, special ammunition. Having one is enough to use it.
 * It has levels like a weapon does: the numbers its text marks multiply by the level, and the
 * price and the DC come from it (itemPrice and itemDc in @wander/rules).
 */
export const item = defineContentType({
  id: 'item',
  tab: 'Items',
  label: { singular: label('Item', 'Item'), plural: label('Itens', 'Items') },
  ids: { kind: 'counter', prefix: 'ITE', digits: 3 },
  nameKey: 'name',
  listColumns: ['status'],
  fields: [
    name,
    { key: 'categories', type: 'tags', options: { tab: 'Categories', column: 'name' }, label: label('Categorias', 'Categories') },
    { key: 'price', type: 'number', integer: true, min: 1, recommended: true, label: label('Preço no nível 1 (Pratas)', 'Price at level 1 (Silver)') },
    { key: 'cast_time', type: 'enum', options: { tab: 'CastTimes', column: 'name' }, label: label('Tempo de uso (vazio na munição)', 'Use time (empty for ammunition)') },
    { key: 'save_stat', type: 'enum', options: { tab: 'Stats', column: 'code' }, label: label('Teste do Alvo (vazio se não tem)', "Target's Test (empty if none)") },
    { key: 'dc_stat', type: 'enum', options: { tab: 'Stats', column: 'code' }, label: label('Atributo somado à CD (vazio: o do Dano da Arma)', "Stat added to the DC (empty: the weapon's damage stat)") },
    description(),
    { key: 'notes', type: 'richtext', designer: true, label: label('Notas', 'Notes') },
    inspiredBy,
    stolenFrom,
    source,
    status,
  ],
});

export const CONTENT_TYPES = [discipline, skill, condition, trait, keyword, equipment, characteristic, item] as const;

export const contentType = (id: string) => {
  const type = CONTENT_TYPES.find((t) => t.id === id);
  if (!type) throw new Error(`unknown content type ${id}`);
  return type;
};
