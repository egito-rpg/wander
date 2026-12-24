/**
 * Which symbol stands for what in the game. Content is named in Portuguese, so the keys are
 * the names Wander Data stores.
 */
import type { IconName } from './sheet.ts';

const BY_NAME: Record<string, IconName> = {
  // Skill tags.
  Alerta: 'bell', Arcano: 'gem', Armadilha: 'trap', 'Ataque à Distância': 'bow', 'Ataque Corpo-a-corpo': 'sword', 'Ataque em Área': 'blast',
  Barreira: 'mirror', Buff: 'swirl', Clarividência: 'orb', Combate: 'clash', 'Criação de Personagem': 'person', Cura: 'heal', Desarmado: 'fist',
  Descanso: 'tent', Disciplina: 'book', Divino: 'angel', Escudo: 'shield', Foco: 'mind', Fogo: 'fire', Fúria: 'rage', Furtividade: 'ghost',
  Grappling: 'hand', Ilusão: 'mask', Liderança: 'crown', Luz: 'sun', Magia: 'hat', Movimento: 'boot', Ofício: 'hammer', Passiva: 'gear',
  Ritual: 'candle', Sobrevivência: 'leaf', Trevas: 'moon', Vestes: 'robe', Vida: 'sprout',
  Bomba: 'blast', Munição: 'pierce', Revestimento: 'venom',
  // Cast times and costs. Vigor, Vida and Esperança, which these go against, have their own symbols below.
  Ação: 'clock', 'Ação Especial': 'stopwatch', Atividade: 'hourglass', Fadiga: 'drop', Motivação: 'sparkles', Ferida: 'claws',
  // Rules terms, on their own cards.
  Alvo: 'target', Vantagem: 'up', Desvantagem: 'down', Turno: 'round', Rodada: 'round', 'Alcance Corpo-a-corpo': 'sword', 'Alcance à Distância': 'bow',
  'Terreno Difícil': 'rocks', 'Descanso Longo': 'bed', Região: 'map', Jornada: 'compass', 'Pontos de Experiência': 'spark', Explosão: 'blast',
  Deslocamento: 'boot', Analisar: 'lens', Defender: 'shield', Teste: 'die', 'Sucesso Crítico': 'spark', 'Falha Crítica': 'skull', Chefe: 'crown',
  Disparada: 'boot',
  // Equipment categories and damage types.
  'Corpo-a-corpo': 'sword', 'À Distância': 'bow', Especiais: 'hat', Escudos: 'shield', Corte: 'slash', Perfuração: 'pierce', Esmagamento: 'blunt',
  // Conditions.
  Sangrando: 'bloodDrop', Envenenado: 'poison', Queimando: 'burning', Paralisado: 'stun', 'Próximo da Morte': 'skull', Agarrado: 'hand', Cego: 'blind',
  Confuso: 'dizzy', Derrubado: 'fallen', Dor: 'pain', Escondido: 'ghost', Inconsciente: 'sleep',
};

/** The symbol of a tag, cast time, cost unit, rules term or condition. */
export const iconOf = (name: string): IconName | undefined => BY_NAME[name];

const BY_STAT: Record<string, IconName> = {
  FIS: 'punch', SEN: 'eye', INF: 'speech', ESP: 'spirit', TEC: 'wrench', CON: 'manual', INS: 'crystalBall', VIG: 'heartbeat', VID: 'redHeart', ESPE: 'warmSun', DES: 'boot', QUA: 'spark',
  // Not a row of Stats, but the character sheet shows it like the other resources.
  MANA: 'mana',
};
export const statIcon = (code: string): IconName | undefined => BY_STAT[code];

const DISCIPLINES: Record<string, { icon: IconName; color: string }> = {
  ARC: { icon: 'gem', color: '#6d4a94' },
  ATI: { icon: 'bow', color: '#6d7a45' },
  FOG: { icon: 'fire', color: '#94402c' },
  GRA: { icon: 'hand', color: '#8a6038' },
  CLA: { icon: 'orb', color: '#3f6f93' },
  LUZ: { icon: 'sun', color: '#a07c2e' },
  VID: { icon: 'sprout', color: '#437a4a' },
  TRE: { icon: 'moon', color: '#3d3c6b' },
  COM: { icon: 'clash', color: '#7d3a44' },
  LID: { icon: 'crown', color: '#5b5fa0' },
  ALQ: { icon: 'potion', color: '#3d7a78' },
  RAS: { icon: 'quill', color: '#5c6070' },
  WWN: { icon: 'redbook', color: '#6b5a50' },
  CAI: { icon: 'greenbook', color: '#50675a' },
  OSE: { icon: 'purplebook', color: '#5d5370' },
  OUT: { icon: 'map', color: '#5f6b52' },
  OUP: { icon: 'map', color: '#5f6b52' },
  OUE: { icon: 'map', color: '#5f6b52' },
};
/** A discipline's symbol and the color behind it. */
export const disciplineIcon = (id: string): { icon: IconName; color: string } | undefined => DISCIPLINES[id];

const BY_STATUS: Record<string, IconName> = { draft: 'quill', alpha: 'padlock', patreon: 'coin', playtest: 'flask', deleted: 'grave' };
export const statusIcon = (status: string): IconName | undefined => BY_STATUS[status];

/** The Editor's tabs (content types, then the other screens) and views. */
export const TAB_ICONS: Record<string, IconName> = {
  discipline: 'book', skill: 'clash', condition: 'poison', trait: 'scales', keyword: 'greenbook', equipment: 'sword', characteristic: 'gear', item: 'potion', translations: 'letters', lists: 'scroll',
  list: 'list', sheet: 'quill', cards: 'cards', graph: 'links',
};
