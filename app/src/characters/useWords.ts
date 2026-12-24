/** What the sheet calls things, in the reader's language: names and texts from Wander Data, where a number comes from, and what's left to do. */
import { useMemo } from 'react';
import type { TabName } from '@wander/content';
import {
  formatSkillRequirements, inLanguage, listOf, skillGroups, translateName,
  type DerivedSheet, type Equipment, type SheetProblem, type Skill, type StatRequirement, type TermSource, type Trait, type TraitLevel,
} from '@wander/rules';
import { useContent, useLanguage } from '@wander/ui';

interface Named { id: string; name: string; name_en: string }
interface Described { id: string; description: string; description_en: string }

export function useWords() {
  const content = useContent();
  const { language, t } = useLanguage();
  return useMemo(() => {
    const name = (tab: TabName, row: Named) => inLanguage(content, language, { tab, id: row.id, field: 'name' }, row.name, row.name_en);
    const text = (tab: TabName, row: Described) => inLanguage(content, language, { tab, id: row.id, field: 'description' }, row.description, row.description_en);
    const stat = (code: string) => {
      if (code === 'MANA') return t('character.mana');
      const found = content.stats.find((s) => s.code === code);
      return found ? (language === 'en' && found.name_en) || found.name_pt : code;
    };
    const traitOf = (level: TraitLevel) => content.trait.find((trait): trait is Trait => trait.levels.some((l) => l.id === level.id));
    const trait = (level: TraitLevel) => { const found = traitOf(level); return found ? name('Traits', found) : level.id; };
    const tier = (level: TraitLevel) => translateName(content, 'TraitTiers', level.tier, language);
    const damageType = (type: string) => translateName(content, 'DamageTypes', type, language);

    const either = (group: StatRequirement[]) =>
      listOf(group.map(({ stat: code, value }) => t('character.needsStat', { value, stat: code === 'QUA' ? t('character.anyStat') : stat(code) })), language, 'disjunction');
    /** "4 de Físico ou 4 de Técnica": the attributes a thing still asks for. */
    const asks = (groups: StatRequirement[][]) => listOf(groups.map(either), language, 'conjunction');
    /** Everything a skill still asks for: attributes, then other skills. */
    const skillAsks = (skill: Skill, d: DerivedSheet) => {
      const others = d.missing(skill).some((unmet) => unmet.kind === 'skill') && formatSkillRequirements(skillGroups(skill), content, language);
      return listOf([asks(d.unmetStats(skill)), others].filter((part): part is string => !!part), language, 'conjunction');
    };

    /** Where a part of a number comes from. */
    const source = (from: TermSource): string => {
      switch (from.kind) {
        case 'stat': return stat(from.code);
        case 'skill': return name('Skills', from.skill);
        case 'trait': return trait(from.level);
        case 'equipment': return equipmentSource(from.equipment);
        default: return t(`character.from.${from.kind}`);
      }
    };
    const equipmentSource = (equipment: Equipment) => {
      const own = name('Equipment', equipment);
      return equipment.category === 'Vestes' ? t('character.from.veste', { name: own }) : own;
    };

    const problem = (p: SheetProblem, d: DerivedSheet): string => {
      switch (p.kind) {
        case 'xpLeft': case 'xpOver': case 'pdLeft': case 'pdOver': return t(`character.left.${p.kind}`, { count: p.count });
        case 'skill': return t('character.left.needs', { name: name('Skills', p.skill), what: skillAsks(p.skill, d) || t('character.left.otherSkill') });
        case 'trait': return t('character.left.needs', { name: trait(p.level), what: t('character.left.otherLevel') });
        case 'equipment': return t('character.left.needs', { name: name('Equipment', p.equipment), what: asks(d.unmetStats(p.equipment)) });
        default: return t(`character.left.${p.kind}`);
      }
    };
    return { name, text, stat, trait, tier, damageType, asks, skillAsks, source, problem };
  }, [content, language, t]);
}
