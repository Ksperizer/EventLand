/** Use cases: what each connected client may ask, and who is told about it. */
import { timingSafeEqual } from 'node:crypto';
import { initialProperties } from '../../partage/domain/catalog.ts';
import { normalizeCode } from '../../partage/domain/identity.ts';
import {
  type ClientMessage,
  type Mode,
  parseClientMessage,
  type PublicCharacter,
  type ServerMessage,
} from '../../partage/protocol/messages.ts';
import { RateLimit } from '../domain/rate-limit.ts';
import type { Character, Scene, SceneEvent } from '../domain/scene.ts';

export interface Client {
  send(message: ServerMessage): void;
  close(): void;
}

export interface HubOptions {
  scene: Scene;
  mode: Mode;
  stationKey: string;
  now: () => number;
}

export interface Session {
  receive(raw: string): void;
  disconnect(): void;
}

type Role = Extract<ClientMessage, { type: 'bonjour' }>['role'];

const toPublic = ({ id, nickname, properties }: Character): PublicCharacter => ({
  id,
  pseudonyme: nickname,
  proprietes: properties,
});

const toMessage = (event: SceneEvent): ServerMessage => {
  switch (event.type) {
    case 'arrivee':
      return { type: 'arrivee', personnage: toPublic(event.character) };
    case 'modification':
      return { type: 'modification', personnage: toPublic(event.character), lignes: event.lines };
    case 'depart':
      return event;
  }
};

const sameSecret = (given: string, expected: string): boolean => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const refusal = (motif: string, raison: 'cle' | 'demande' = 'demande'): ServerMessage => ({
  type: 'refus',
  raison,
  motif,
});

export class Hub {
  readonly #options: HubOptions;
  readonly #listeners = new Set<Client>();

  constructor(options: HubOptions) {
    this.#options = options;
  }

  connect(client: Client): Session {
    let role: Role | undefined;
    const creations = new RateLimit(1, 10_000);
    const modifications = new RateLimit(5, 1000);

    const handle = (message: ClientMessage): void => {
      const { scene, mode, stationKey, now } = this.#options;
      if (message.type === 'bonjour') {
        if (message.role === 'poste' && !sameSecret(message.cle ?? '', stationKey)) {
          client.send(refusal('Clé incorrecte.', 'cle'));
          client.close();
          return;
        }
        role = message.role;
        this.#listeners.add(client);
        client.send({ type: 'etat', mode, personnages: scene.onStage().map(toPublic) });
        return;
      }
      if (role !== 'poste') return client.send(refusal('Cette action n’est pas autorisée ici.'));

      switch (message.type) {
        case 'creer': {
          if (!creations.allow(now())) return client.send(refusal('Doucement ! Attends quelques secondes.'));
          const properties = initialProperties(message.couleur, message.accessoire, message.mouvement);
          const { character, events } = scene.create(message.pseudonyme, properties, now());
          client.send({ type: 'cree', personnage: toPublic(character), code: character.code, jeton: character.token });
          return this.#broadcast(events);
        }
        case 'ouvrir': {
          const character = scene.findByCode(normalizeCode(message.code));
          if (!character) return client.send(refusal('Aucun personnage avec ce code. Vérifie les 4 caractères.'));
          return client.send({ type: 'ouvert', personnage: toPublic(character), code: character.code });
        }
        case 'modifier': {
          if (!modifications.allow(now())) return client.send(refusal('Doucement ! Attends une seconde.'));
          const outcome = scene.modify(message.id, message.programme, now());
          if (!outcome.ok) return client.send(refusal(outcome.reason));
          return this.#broadcast(outcome.events);
        }
      }
    };

    return {
      receive: (raw) => {
        const message = parseClientMessage(raw);
        if (message) handle(message);
        else client.send(refusal('Message incompris.'));
      },
      disconnect: () => this.#listeners.delete(client),
    };
  }

  maintain(): void {
    this.#broadcast(this.#options.scene.maintain(this.#options.now()));
  }

  #broadcast(events: SceneEvent[]): void {
    for (const message of events.map(toMessage)) {
      for (const listener of this.#listeners) listener.send(message);
    }
  }
}
