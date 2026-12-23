/*
 * C'est ce code qui fait avancer ton personnage sur le grand écran.
 * (Shown as is to visitors by the code station: keep it short and readable.)
 */

/** À vitesse = 1, le personnage avance de 44 pixels chaque seconde. */
const PIXELS_PAR_SECONDE = 44;

export interface Walker {
  x: number;
  direction: 1 | -1;
}

/** `vitesse` is the number the visitor typed; `seconds` is the time since the last frame. */
export function applySpeed(walker: Walker, vitesse: number, seconds: number, left: number, right: number): Walker {
  const x = walker.x + walker.direction * vitesse * PIXELS_PAR_SECONDE * seconds;

  // Au bord de l'écran, il rebondit et repart dans l'autre sens.
  if (x > right) return { x: Math.max(left, 2 * right - x), direction: -1 };
  if (x < left) return { x: Math.min(right, 2 * left - x), direction: 1 };

  return { x, direction: walker.direction };
}
