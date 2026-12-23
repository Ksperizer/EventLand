/** Runs a stage on a canvas: used by the big screen and by the previews. */
import { drawCharacter } from './character.dom.ts';
import { type Actor, BODY_RADIUS, LANES, Stage } from './stage.ts';
import { THEME } from './theme.ts';

/** Longest step simulated at once, after the tab was asleep. */
const MAX_STEP_SECONDS = 0.1;
const LANE_HEIGHT = 46;
const NAME_SIZE = 30;
const ANNOUNCE_SCALE = 2.4;

function drawName(context: CanvasRenderingContext2D, actor: Actor, ground: number, announced: boolean): void {
  const size = NAME_SIZE * (announced ? ANNOUNCE_SCALE : 1);
  const top = ground - actor.altitude - BODY_RADIUS * actor.properties.taille * 3 - 8;
  context.font = `700 ${size}px ${THEME.font}`;
  context.textAlign = 'center';
  const half = context.measureText(actor.nickname).width / 2;
  const x = Math.min(Math.max(actor.x, half), context.canvas.width - half);
  const y = Math.max(top, size);
  context.lineWidth = size / 5;
  context.strokeStyle = THEME.dark;
  context.strokeText(actor.nickname, x, y);
  context.fillStyle = announced ? THEME.highlight : THEME.light;
  context.fillText(actor.nickname, x, y);
}

function drawHalo(context: CanvasRenderingContext2D, actor: Actor, ground: number, now: number): void {
  const r = BODY_RADIUS * actor.properties.taille;
  // One slow pulse per second: well under the photosensitivity limit.
  context.lineWidth = 10 + 4 * Math.sin((now / 1000) * Math.PI * 2);
  context.strokeStyle = THEME.highlight;
  context.beginPath();
  context.arc(actor.x, ground - actor.altitude - 1.2 * r, 1.9 * r, 0, Math.PI * 2);
  context.stroke();
}

/** The canvas keeps its own resolution; style sheets scale it to the window. */
export function animateStage(canvas: HTMLCanvasElement, stage: Stage, onFrame: (now: number) => void = () => {}): void {
  const context = canvas.getContext('2d')!;
  let last = performance.now();

  const frame = (time: number): void => {
    stage.advance(Math.min((time - last) / 1000, MAX_STEP_SECONDS));
    last = time;
    const now = Date.now();
    const floor = canvas.height - 40;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = THEME.ground;
    context.fillRect(0, floor - (LANES - 1) * LANE_HEIGHT - 10, canvas.width, canvas.height);

    const actors = [...stage.actors()].sort((a, b) => a.lane - b.lane);
    for (const actor of actors) {
      const ground = floor - (LANES - 1 - actor.lane) * LANE_HEIGHT;
      if (stage.change?.id === actor.id && now < stage.change.until) drawHalo(context, actor, ground, now);
      drawCharacter(context, actor, ground);
    }
    for (const actor of actors) {
      drawName(context, actor, floor - (LANES - 1 - actor.lane) * LANE_HEIGHT, now < actor.announcedUntil);
    }
    onFrame(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
