/** What moves on screen. Positions live here and never travel over the network. */
import type { Properties } from '../../partage/domain/catalog.ts';
import type { ChangedLine } from '../../partage/domain/program.ts';
import type { PublicCharacter, ServerMessage } from '../../partage/protocol/messages.ts';
import { applySpeed, type Walker } from './speed.ts';

export const ARRIVAL_MS = 3000;
export const CHANGE_MS = 4000;
export const TRAIL_SPEED = 10;
export const BODY_RADIUS = 42;
/** Depth rows, so that characters can cross each other. */
export const LANES = 4;

const TRAIL_LENGTH = 12;
const GRAVITY = 2200;
const JUMP_HEIGHT_PER_UNIT = 42;
const JUMPS_PER_SECOND = 0.45;
const ENTRY_ALTITUDE = 600;

export interface Actor extends Walker {
  id: string;
  nickname: string;
  properties: Properties;
  lane: number;
  altitude: number;
  climb: number;
  announcedUntil: number;
  trail: { x: number; altitude: number }[];
}

export interface Change {
  id: string;
  nickname: string;
  lines: ChangedLine[];
  until: number;
}

export class Stage {
  change: Change | undefined;
  readonly #actors = new Map<string, Actor>();
  readonly #width: number;
  readonly #random: () => number;

  constructor(width: number, random: () => number = Math.random) {
    this.#width = width;
    this.#random = random;
  }

  actors(): Iterable<Actor> {
    return this.#actors.values();
  }

  actor(id: string): Actor | undefined {
    return this.#actors.get(id);
  }

  handle(message: ServerMessage, now: number): void {
    switch (message.type) {
      case 'etat': {
        const kept = new Set(message.personnages.map((character) => character.id));
        for (const id of this.#actors.keys()) if (!kept.has(id)) this.#actors.delete(id);
        for (const character of message.personnages) this.put(character);
        break;
      }
      case 'arrivee':
        Object.assign(this.put(message.personnage), { altitude: ENTRY_ALTITUDE, announcedUntil: now + ARRIVAL_MS });
        break;
      case 'modification': {
        const { id, nickname } = this.put(message.personnage);
        this.change = { id, nickname, lines: message.lignes, until: now + CHANGE_MS };
        break;
      }
      case 'depart':
        this.#actors.delete(message.id);
        break;
    }
  }

  /** Adds a character, or updates one without moving it. */
  put({ id, pseudonyme, proprietes }: PublicCharacter): Actor {
    const known = this.#actors.get(id);
    if (known) return Object.assign(known, { properties: proprietes });
    const actor: Actor = {
      id,
      nickname: pseudonyme,
      properties: proprietes,
      x: BODY_RADIUS + this.#random() * (this.#width - 2 * BODY_RADIUS),
      direction: this.#random() < 0.5 ? -1 : 1,
      lane: Math.floor(this.#random() * LANES),
      altitude: 0,
      climb: 0,
      announcedUntil: 0,
      trail: [],
    };
    this.#actors.set(id, actor);
    return actor;
  }

  advance(seconds: number): void {
    for (const actor of this.#actors.values()) {
      const { vitesse, saut, taille } = actor.properties;
      const margin = BODY_RADIUS * taille;
      if (vitesse >= TRAIL_SPEED) actor.trail = [{ x: actor.x, altitude: actor.altitude }, ...actor.trail].slice(0, TRAIL_LENGTH);
      else actor.trail = [];
      Object.assign(actor, applySpeed(actor, vitesse, seconds, margin, this.#width - margin));
      this.#jump(actor, saut, seconds);
    }
  }

  #jump(actor: Actor, saut: number, seconds: number): void {
    if (actor.altitude === 0 && saut > 0 && this.#random() < JUMPS_PER_SECOND * seconds) {
      actor.climb = Math.sqrt(2 * GRAVITY * saut * JUMP_HEIGHT_PER_UNIT);
    }
    if (actor.altitude === 0 && actor.climb <= 0) return;
    actor.climb -= GRAVITY * seconds;
    actor.altitude = Math.max(0, actor.altitude + actor.climb * seconds);
    if (actor.altitude === 0) actor.climb = 0;
  }
}
