import { describe, expect, it } from 'vitest';
import { initialProperties } from './catalog.ts';
import { changedLines, formatProgram, MAX_PROGRAM_BYTES, parseProgram } from './program.ts';

const base = initialProperties('orange', 'casquette', 'tranquille');

function parsed(source: string) {
  const result = parseProgram(source, base);
  if (!result.ok) throw new Error(result.errors.map((e) => e.message).join('\n'));
  return result;
}

function firstError(source: string) {
  const result = parseProgram(source, base);
  if (result.ok) throw new Error('expected an invalid program');
  return result.errors[0]!;
}

describe('formatProgram', () => {
  it('writes the initial program of the specification', () => {
    expect(formatProgram(base)).toBe(
      'couleur = "orange"\naccessoire = "casquette"\nvitesse = 2\nsaut = 1\ntaille = 1',
    );
  });

  it('round-trips through the parser, decimals included', () => {
    const props = { ...base, taille: 1.5 };
    expect(parsed(formatProgram(props)).properties).toEqual(props);
  });
});

describe('parseProgram', () => {
  it('applies the big moment', () => {
    expect(parsed('vitesse = 20').properties).toEqual({ ...base, vitesse: 20 });
  });

  it('accepts blank lines, comments, semicolons and decimal commas', () => {
    const source = '\n// salut\n  vitesse=7 ; // vite\ntaille = 1,5\ncouleur = \'bleu\';\n';
    expect(parsed(source).properties).toMatchObject({ vitesse: 7, taille: 1.5, couleur: 'bleu' });
  });

  it('accepts windows line endings and ignores the case of text values', () => {
    expect(parsed('couleur = "Bleu"\r\nvitesse = 3\r\n').properties.couleur).toBe('bleu');
  });

  it('keeps previous values for missing properties and for an empty text', () => {
    expect(parsed('').properties).toEqual(base);
  });

  it.each([
    ['vitesse = 999', 'vitesse', 50],
    ['vitesse = -3', 'vitesse', 0],
    ['saut = 11', 'saut', 10],
    ['taille = 0,1', 'taille', 0.5],
    [`vitesse = ${'9'.repeat(400)}`, 'vitesse', 50],
  ] as const)('clamps "%s" with a playful notice', (source, key, expected) => {
    const result = parsed(source);
    expect(result.properties[key]).toBe(expected);
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0]!.line).toBe(1);
  });

  it('names the line with a missing value', () => {
    expect(firstError('couleur = "vert"\n\nvitesse =')).toEqual({
      line: 3,
      message: 'Ligne 3 : il manque une valeur après le signe égal',
    });
  });

  it.each([
    ['vitesse 20', 'signe égal'],
    ['= 20', 'nom'],
    ['vitesse = vite', 'nombre'],
    ['vitesse = "20"', 'sans guillemets'],
    ['couleur = vert', 'guillemets'],
    ['couleur = "vert', 'guillemets'],
    ['couleur = "fuchsia"', 'orange'],
    ['accessoire = "épée"', 'casquette'],
    ['vitese = 20', 'vitesse'],
    ['pouvoir = 20', 'couleur'],
    ['constructor = 20', 'couleur'],
    ['<script>alert(1)</script>', 'signe égal'],
    ['vitesse = alert(1)', 'nombre'],
  ])('rejects "%s" with a helpful message', (source, hint) => {
    const error = firstError(source);
    expect(error.message).toMatch(/^Ligne 1 : /);
    expect(error.message).toContain(hint);
  });

  it('reports every faulty line', () => {
    const result = parseProgram('vitesse =\nsaut =', base);
    expect(result.ok === false && result.errors.map((e) => e.line)).toEqual([1, 2]);
  });

  it('rejects a program too long to be sent', () => {
    expect(firstError('//' + 'é'.repeat(MAX_PROGRAM_BYTES)).message).toContain('trop long');
    expect(firstError('a'.repeat(10_000)).message).toContain('trop long');
  });
});

describe('changedLines', () => {
  it('describes each modified line', () => {
    expect(changedLines(base, { ...base, vitesse: 20, couleur: 'vert' })).toEqual([
      { before: 'couleur = "orange"', after: 'couleur = "vert"' },
      { before: 'vitesse = 2', after: 'vitesse = 20' },
    ]);
  });

  it('is empty when nothing changed', () => {
    expect(changedLines(base, { ...base })).toEqual([]);
  });
});
