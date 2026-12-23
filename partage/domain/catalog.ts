/** Closed lists and limits of the character language. Values are visitor-facing, hence French. */

export const COLORS = [
  'rouge', 'orange', 'jaune', 'vert', 'bleu', 'violet', 'rose', 'marron', 'gris', 'blanc',
] as const;

export const ACCESSORIES = [
  'aucun', 'casquette', 'chapeau', 'lunettes', 'couronne', 'casque', 'nœud', 'antenne',
] as const;

/** A "way of moving" only presets the jump and size of a new character. */
export const MOVEMENTS = {
  tranquille: { saut: 1, taille: 1 },
  bondissant: { saut: 4, taille: 0.8 },
  costaud: { saut: 0.5, taille: 1.5 },
} as const;

export const LIMITS = {
  vitesse: { min: 0, max: 50 },
  saut: { min: 0, max: 10 },
  taille: { min: 0.5, max: 3 },
} as const;

export const INITIAL_SPEED = 2;

export type Color = (typeof COLORS)[number];
export type Accessory = (typeof ACCESSORIES)[number];
export type Movement = keyof typeof MOVEMENTS;

export interface Properties {
  couleur: Color;
  accessoire: Accessory;
  vitesse: number;
  saut: number;
  taille: number;
}

export function initialProperties(couleur: Color, accessoire: Accessory, movement: Movement): Properties {
  return { couleur, accessoire, vitesse: INITIAL_SPEED, ...MOVEMENTS[movement] };
}
