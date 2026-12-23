/** Canvas drawing of one character: a round body, two eyes, two feet and an accessory. */
import type { Accessory } from '../../partage/domain/catalog.ts';
import { type Actor, BODY_RADIUS } from './stage.ts';
import { CHARACTER_COLORS, THEME } from './theme.ts';

type Painter = (context: CanvasRenderingContext2D, r: number) => void;

function disc(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string): void {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

function shape(context: CanvasRenderingContext2D, color: string, points: [number, number][]): void {
  context.fillStyle = color;
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.fill();
}

/** Drawn around the body centre, facing right. */
const ACCESSORIES: Record<Accessory, Painter> = {
  aucun: () => {},
  casquette: (c, r) => {
    shape(c, THEME.accent, [[-0.7 * r, -0.7 * r], [-0.4 * r, -1.25 * r], [0.4 * r, -1.25 * r], [0.7 * r, -0.7 * r]]);
    c.fillRect(0.4 * r, -0.85 * r, 0.8 * r, 0.18 * r);
  },
  chapeau: (c, r) => {
    c.fillStyle = THEME.light;
    c.fillRect(-0.9 * r, -1.05 * r, 1.8 * r, 0.18 * r);
    c.fillRect(-0.5 * r, -1.8 * r, r, 0.8 * r);
  },
  lunettes: (c, r) => {
    c.strokeStyle = THEME.accent;
    c.lineWidth = 0.1 * r;
    for (const x of [0.12 * r, 0.62 * r]) c.strokeRect(x - 0.22 * r, -0.45 * r, 0.44 * r, 0.4 * r);
  },
  couronne: (c, r) =>
    shape(c, THEME.highlight, [
      [-0.6 * r, -0.8 * r], [-0.7 * r, -1.5 * r], [-0.3 * r, -1.15 * r], [0, -1.65 * r],
      [0.3 * r, -1.15 * r], [0.7 * r, -1.5 * r], [0.6 * r, -0.8 * r],
    ]),
  casque: (c, r) => {
    c.strokeStyle = THEME.light;
    c.lineWidth = 0.14 * r;
    c.beginPath();
    c.arc(0, 0, 1.08 * r, Math.PI, Math.PI * 2);
    c.stroke();
    for (const x of [-r, r]) disc(c, x, 0, 0.26 * r, THEME.accent);
  },
  'nœud': (c, r) => {
    shape(c, '#ff84ef', [[0, -r], [-0.6 * r, -1.35 * r], [-0.6 * r, -0.7 * r]]);
    shape(c, '#ff84ef', [[0, -r], [0.6 * r, -1.35 * r], [0.6 * r, -0.7 * r]]);
  },
  antenne: (c, r) => {
    c.fillStyle = THEME.light;
    c.fillRect(-0.05 * r, -1.6 * r, 0.1 * r, 0.7 * r);
    disc(c, 0, -1.65 * r, 0.2 * r, THEME.highlight);
  },
};

export function drawCharacter(context: CanvasRenderingContext2D, actor: Actor, ground: number): void {
  const { couleur, accessoire, taille } = actor.properties;
  const r = BODY_RADIUS * taille;
  const color = CHARACTER_COLORS[couleur];
  const feet = ground - actor.altitude;

  actor.trail.forEach(({ x, altitude }, age) => {
    context.globalAlpha = 0.4 * (1 - age / actor.trail.length);
    disc(context, x, ground - altitude - 1.2 * r, r * (1 - age / (2 * actor.trail.length)), color);
  });
  context.globalAlpha = 1;

  context.save();
  context.translate(actor.x, feet - 1.2 * r);
  const step = Math.sin(actor.x / (0.4 * r)) * 0.18 * r;
  for (const side of [-1, 1]) disc(context, side * 0.45 * r, 0.98 * r + (actor.altitude ? 0 : side * step), 0.24 * r, color);
  disc(context, 0, 0, r, color);
  context.scale(actor.direction, 1);
  for (const x of [0.12 * r, 0.62 * r]) {
    disc(context, x, -0.25 * r, 0.2 * r, '#ffffff');
    disc(context, x + 0.06 * r, -0.25 * r, 0.1 * r, THEME.dark);
  }
  ACCESSORIES[accessoire](context, r);
  context.restore();
}
