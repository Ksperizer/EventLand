/**
 * Parser of the character language. The input is only read, never executed.
 * The code station and the server both use this module.
 */
import { ACCESSORIES, COLORS, LIMITS, type Properties } from './catalog.ts';

/** Keeps a whole `modifier` message under the 2 KB network limit. */
export const MAX_PROGRAM_BYTES = 1500;

export interface Diagnostic {
  line: number;
  message: string;
}

export type ParseResult =
  | { ok: true; properties: Properties; notices: Diagnostic[] }
  | { ok: false; errors: Diagnostic[] };

export interface ChangedLine {
  before: string;
  after: string;
}

type Key = keyof Properties;
type NumericKey = keyof typeof LIMITS;

const TEXT_VALUES = { couleur: COLORS, accessoire: ACCESSORIES } as const;
const KEYS: readonly Key[] = ['couleur', 'accessoire', 'vitesse', 'saut', 'taille'];

const CLAMP_NOTICES: Record<NumericKey, { low: string; high: string }> = {
  vitesse: {
    low: 'En marche arrière ? Pas ici : vitesse reste à 0.',
    high: 'Waouh, plus vite que la lumière ? On s’arrête à 50 !',
  },
  saut: {
    low: 'Creuser un trou n’est pas sauter : saut reste à 0.',
    high: 'Direction la Lune ? Le plafond est à 10 !',
  },
  taille: {
    low: 'On ne te verrait plus : taille minimale 0,5.',
    high: 'Il ne rentrerait plus dans l’écran : taille maximale 3.',
  },
};

/** A line that cannot be applied; its message is shown to the visitor. */
class LineError extends Error {}

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

const formatValue = (value: string | number): string =>
  typeof value === 'string' ? `"${value}"` : String(value);

const formatAssignment = (properties: Properties, key: Key): string =>
  `${key} = ${formatValue(properties[key])}`;

export const formatProgram = (properties: Properties): string =>
  KEYS.map((key) => formatAssignment(properties, key)).join('\n');

export const changedLines = (before: Properties, after: Properties): ChangedLine[] =>
  KEYS.filter((key) => before[key] !== after[key]).map((key) => ({
    before: formatAssignment(before, key),
    after: formatAssignment(after, key),
  }));

/** Removes a trailing `//` comment that is not inside quotes, then the optional semicolon. */
function stripLine(line: string): string {
  const code = /^(?:"[^"]*"?|'[^']*'?|\/(?!\/)|[^"'/])*/.exec(line)![0];
  return code.trim().replace(/\s*;$/, '');
}

/** Number of single-character edits between two words, to suggest the intended property. */
function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const substitution = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      current.push(Math.min(previous[j]! + 1, current[j - 1]! + 1, substitution));
    }
    previous = current;
  }
  return previous[b.length]!;
}

function toKey(name: string): Key {
  const key = KEYS.find((candidate) => candidate === name);
  if (key) return key;
  const close = KEYS.find((candidate) => distance(candidate, name.toLowerCase()) <= 2);
  throw new LineError(
    close
      ? `je ne connais pas « ${name} ». Voulais-tu écrire « ${close} » ?`
      : `je ne connais pas « ${name} ». Tu peux changer : ${KEYS.join(', ')}`,
  );
}

function readText(key: keyof typeof TEXT_VALUES, raw: string): string {
  const quoted = /^(["'])(.*)\1$/.exec(raw);
  if (!quoted) throw new LineError(`mets la valeur entre guillemets, par exemple ${key} = "${TEXT_VALUES[key][1]}"`);
  const wanted = quoted[2]!.trim().toLowerCase();
  const value = TEXT_VALUES[key].find((candidate) => candidate === wanted);
  if (value === undefined) throw new LineError(`${key} peut être : ${TEXT_VALUES[key].join(', ')}`);
  return value;
}

function readNumber(key: NumericKey, raw: string): { value: number; notice?: string } {
  if (/^["']/.test(raw)) throw new LineError(`${key} est un nombre : écris-le sans guillemets`);
  if (!/^-?\d+(?:[.,]\d+)?$/.test(raw)) throw new LineError(`${key} attend un nombre, par exemple ${key} = 3`);
  const typed = Number(raw.replace(',', '.'));
  const { min, max } = LIMITS[key];
  if (typed < min) return { value: min, notice: CLAMP_NOTICES[key].low };
  if (typed > max) return { value: max, notice: CLAMP_NOTICES[key].high };
  return { value: typed };
}

/** Applies one non-empty line to `target` and returns a notice if a value was clamped. */
function applyLine(code: string, target: Properties): string | undefined {
  const equals = code.indexOf('=');
  if (equals < 0) throw new LineError('il manque le signe égal, par exemple vitesse = 3');
  const name = code.slice(0, equals).trim();
  const raw = code.slice(equals + 1).trim();
  if (!name) throw new LineError('il manque un nom avant le signe égal');
  const key = toKey(name);
  if (!raw) throw new LineError('il manque une valeur après le signe égal');
  if (key === 'couleur' || key === 'accessoire') {
    Object.assign(target, { [key]: readText(key, raw) });
    return undefined;
  }
  const { value, notice } = readNumber(key, raw);
  target[key] = value;
  return notice;
}

/** Properties absent from the program keep their previous value. */
export function parseProgram(source: string, previous: Properties): ParseResult {
  if (byteLength(JSON.stringify(source)) > MAX_PROGRAM_BYTES) {
    return { ok: false, errors: [{ line: 1, message: 'Ton programme est trop long : garde cinq lignes.' }] };
  }
  const properties = { ...previous };
  const notices: Diagnostic[] = [];
  const errors: Diagnostic[] = [];
  source.split(/\r?\n/).forEach((text, index) => {
    const code = stripLine(text);
    if (!code) return;
    const line = index + 1;
    try {
      const notice = applyLine(code, properties);
      if (notice) notices.push({ line, message: notice });
    } catch (error) {
      if (!(error instanceof LineError)) throw error;
      errors.push({ line, message: `Ligne ${line} : ${error.message}` });
    }
  });
  return errors.length > 0 ? { ok: false, errors } : { ok: true, properties, notices };
}
