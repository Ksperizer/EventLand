/** Nicknames from closed lists and short codes: visitors never type free text. */

/** Returns a number in [0, 1), like `Math.random`. */
export type Random = () => number;

// Masculine nouns only, so that every adjective agrees.
const ANIMALS = [
  'Renard', 'Panda', 'Hibou', 'Lynx', 'Dauphin', 'Castor', 'Koala', 'Tigre', 'Loup', 'Faucon',
  'Pingouin', 'Ours', 'Chat', 'Dragon', 'Phoque', 'Lama',
];
const ADJECTIVES = [
  'Malin', 'Rapide', 'Joyeux', 'Curieux', 'Vaillant', 'Discret', 'Audacieux', 'Rigolo',
  'Cosmique', 'Agile', 'Futé', 'Stellaire', 'Intrépide', 'Magique', 'Solaire', 'Géant',
];
const FIRST_NUMBER = 10;
const NUMBER_COUNT = 90;

/** Ambiguous characters (0, O, 1, I, L) are left out. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;

const pick = <T>(items: ArrayLike<T>, random: Random): T => items[Math.floor(random() * items.length)]!;

export function randomNickname(random: Random): string {
  const animal = pick(ANIMALS, random);
  const adjective = pick(ADJECTIVES, random);
  return `${animal} ${adjective} ${FIRST_NUMBER + Math.floor(random() * NUMBER_COUNT)}`;
}

export function isNickname(value: string): boolean {
  const [animal = '', adjective = '', number = '', ...rest] = value.split(' ');
  return rest.length === 0 && ANIMALS.includes(animal) && ADJECTIVES.includes(adjective)
    && /^[1-9]\d$/.test(number);
}

export function randomCode(random: Random): string {
  return Array.from({ length: CODE_LENGTH }, () => pick(CODE_ALPHABET, random)).join('');
}

export const normalizeCode = (input: string): string => input.replace(/\s/g, '').toUpperCase();
