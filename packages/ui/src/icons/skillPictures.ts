/**
 * Which of the 100 framed pictures in skills.png each skill has, counted from 0 at the left.
 * They're "RPG Ability Icons" by frosty_rabbid (CC0).
 *
 * Pictures go by ID, so renaming a skill keeps its picture. A skill without one here gets the
 * picture of its most telling tag, else of its discipline.
 */
import type { Skill } from '@wander/rules';

export const PICTURES = 100;

/** From HAB-0001 on, 20 per line. */
const BY_NUMBER = [
  19, 81, 80, 82, 19, 44, 72, 15, 3, 44, 80, 42, 59, 15, 57, 29, 21, 51, 80, 29,
  21, 59, 29, 41, 82, 61, 40, 42, 46, 46, 41, 94, 99, 50, 53, 94, 59, 3, 3, 25,
  68, 56, 71, 25, 1, 25, 78, 75, 17, 91, 31, 17, 52, 31, 17, 24, 23, 48, 49, 23,
  71, 61, 40, 72, 55, 10, 31, 94, 13, 11, 49, 10, 13, 84, 1, 82, 24, 56, 13, 55,
  99, 48, 64, 10, 13, 84, 31, 85, 19, 31, 72, 38, 31, 36, 91, 15, 27, 32, 85, 42,
  36, 56, 34, 25, 86, 59, 22, 58, 20, 76, 78, 86, 91, 90, 73, 32, 90, 73, 24, 44,
  36, 55, 56, 36, 31, 3, 59, 25, 34, 72, 68, 32, 73, 35, 90, 15, 55, 81, 59, 22,
  56, 73, 91, 42, 96, 61, 80, 59, 55, 81, 80, 42, 31, 17, 16, 85, 86, 88, 89, 85,
  24, 35, 89, 52, 62, 35, 16, 70, 13, 88, 89, 96, 39, 32, 58, 55, 92, 72, 52, 35,
  13, 50, 93, 48, 22, 58, 36, 79, 23, 59, 24, 83, 96, 11, 96, 94, 74, 12, 27, 56,
  27, 96, 96, 15, 36, 24, 96, 75, 14, 96, 20, 15, 27, 81, 59, 96, 72, 22, 40, 85,
  55, 1, 71, 74, 56, 96, 93, 59, 59, 24, 56, 20, 49, 12, 57, 64, 83, 32, 27, 1,
  72, 36, 12, 29, 96, 58, 13, 11, 99, 48, 57, 10, 13, 11, 23, 29, 24, 70, 13, 44,
];

const BY_TAG: Record<string, number> = {
  Armadilha: 93, Ritual: 74, Cura: 1, Barreira: 56, Escudo: 55, Descanso: 58, Sobrevivência: 79, Movimento: 23, Alerta: 59, Foco: 97, Buff: 36, Ofício: 52,
};
const BY_DISCIPLINE: Record<string, number> = { ARC: 15, ATI: 29, FOG: 42, GRA: 94, CLA: 3, LUZ: 25, VID: 79, TRE: 31, COM: 10, LID: 71, RAS: 13, WWN: 85, CAI: 86, OSE: 88 };
const ANY = 96;

export function pictureOf({ id, categories, discipline_id }: Pick<Skill, 'id' | 'categories' | 'discipline_id'>) {
  const number = /^HAB-(\d+)$/.exec(id);
  const own = number ? BY_NUMBER[Number(number[1]) - 1] : undefined;
  return own ?? BY_TAG[categories.find((tag) => tag in BY_TAG) ?? ''] ?? BY_DISCIPLINE[discipline_id] ?? ANY;
}
