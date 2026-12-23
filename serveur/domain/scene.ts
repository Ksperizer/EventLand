/** The characters and the rules of the stage. Time and randomness are injected. */
import { randomBytes, randomUUID } from 'node:crypto';
import type { Properties } from '../../partage/domain/catalog.ts';
import { type Random, randomCode } from '../../partage/domain/identity.ts';
import { type ChangedLine, changedLines, parseProgram } from '../../partage/domain/program.ts';

export const SCENE_CAPACITY = 60;
/** A character edited more recently than this never leaves the stage. */
export const PROTECTION_MS = 2 * 60 * 1000;

export interface Character {
  id: string;
  code: string;
  token: string;
  nickname: string;
  properties: Properties;
  createdAt: number;
  onStage: boolean;
  /** When it last came on stage: the oldest leaves first. */
  enteredAt: number;
  modifiedAt?: number;
}

export interface Counters {
  created: number;
  modified: number;
}

export interface Snapshot {
  characters: Character[];
  /** Kept per day; they survive the nightly removal of characters. */
  counters: Record<string, Counters>;
}

export type SceneEvent =
  | { type: 'arrivee'; character: Character }
  | { type: 'modification'; character: Character; lines: ChangedLine[] }
  | { type: 'depart'; id: string };

export type ModifyOutcome = { ok: true; events: SceneEvent[] } | { ok: false; reason: string };

const dayOf = (time: number): string => new Date(time).toDateString();

export class Scene {
  readonly #characters: Map<string, Character>;
  readonly #counters: Record<string, Counters>;
  readonly #random: Random;

  constructor(random: Random, snapshot: Snapshot = { characters: [], counters: {} }) {
    this.#random = random;
    this.#characters = new Map(snapshot.characters.map((character) => [character.id, character]));
    this.#counters = snapshot.counters;
  }

  snapshot(): Snapshot {
    return { characters: [...this.#characters.values()], counters: this.#counters };
  }

  find(id: string): Character | undefined {
    return this.#characters.get(id);
  }

  findByCode(code: string): Character | undefined {
    return [...this.#characters.values()].find((character) => character.code === code);
  }

  onStage(): Character[] {
    return [...this.#characters.values()].filter((character) => character.onStage);
  }

  countersFor(time: number): Counters {
    return this.#counters[dayOf(time)] ?? { created: 0, modified: 0 };
  }

  create(nickname: string, properties: Properties, now: number) {
    const character: Character = {
      id: randomUUID(),
      code: this.#freeCode(),
      token: randomBytes(16).toString('hex'),
      nickname,
      properties,
      createdAt: now,
      onStage: true,
      enteredAt: now,
    };
    this.#characters.set(character.id, character);
    this.#count(now, { created: 1, modified: 0 });
    const events: SceneEvent[] = [{ type: 'arrivee', character }, ...this.#trim(now, character)];
    return { character, events };
  }

  modify(id: string, program: string, now: number): ModifyOutcome {
    const character = this.find(id);
    if (!character) return { ok: false, reason: 'Ce personnage n’existe plus.' };
    const result = parseProgram(program, character.properties);
    if (!result.ok) return { ok: false, reason: result.errors[0]!.message };
    const lines = changedLines(character.properties, result.properties);
    if (lines.length === 0) return { ok: true, events: [] };

    const events: SceneEvent[] = [];
    if (!character.onStage) {
      Object.assign(character, { onStage: true, enteredAt: now });
      events.push({ type: 'arrivee', character });
    }
    character.properties = result.properties;
    character.modifiedAt = now;
    this.#count(now, { created: 0, modified: lines.length });
    events.push({ type: 'modification', character, lines }, ...this.#trim(now, character));
    return { ok: true, events };
  }

  /** Periodic housekeeping: nightly removal, then capacity once protections expire. */
  maintain(now: number): SceneEvent[] {
    const events: SceneEvent[] = [];
    for (const character of this.#characters.values()) {
      if (dayOf(character.createdAt) === dayOf(now)) continue;
      this.#characters.delete(character.id);
      if (character.onStage) events.push({ type: 'depart', id: character.id });
    }
    return [...events, ...this.#trim(now)];
  }

  /** Protection wins over capacity: the stage may briefly hold more than the maximum. */
  #trim(now: number, keep?: Character): SceneEvent[] {
    const onStage = this.onStage();
    const leaving = onStage
      .filter((c) => c !== keep && (c.modifiedAt === undefined || now - c.modifiedAt >= PROTECTION_MS))
      .sort((a, b) => a.enteredAt - b.enteredAt)
      .slice(0, Math.max(0, onStage.length - SCENE_CAPACITY));
    return leaving.map((character) => {
      character.onStage = false;
      return { type: 'depart', id: character.id };
    });
  }

  #freeCode(): string {
    let code = randomCode(this.#random);
    while (this.findByCode(code)) code = randomCode(this.#random);
    return code;
  }

  #count(now: number, added: Counters): void {
    const current = this.countersFor(now);
    this.#counters[dayOf(now)] = {
      created: current.created + added.created,
      modified: current.modified + added.modified,
    };
  }
}
