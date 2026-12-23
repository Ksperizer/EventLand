/** Messages exchanged over the WebSocket. Field names follow the specification. */
import { z } from 'zod';
import { ACCESSORIES, COLORS, type Movement, MOVEMENTS, type Properties } from '../domain/catalog.ts';
import { isNickname } from '../domain/identity.ts';
import type { ChangedLine } from '../domain/program.ts';

export const MAX_MESSAGE_BYTES = 2048;

export type Mode = 'local' | 'enligne';

/** What everyone may see of a character: never its code nor its token. */
export interface PublicCharacter {
  id: string;
  pseudonyme: string;
  proprietes: Properties;
}

export type ServerMessage =
  | { type: 'etat'; mode: Mode; personnages: PublicCharacter[] }
  | { type: 'cree'; personnage: PublicCharacter; code: string; jeton: string }
  | { type: 'ouvert'; personnage: PublicCharacter; code: string }
  | { type: 'arrivee'; personnage: PublicCharacter }
  | { type: 'modification'; personnage: PublicCharacter; lignes: ChangedLine[] }
  | { type: 'depart'; id: string }
  | { type: 'refus'; raison: 'cle' | 'demande'; motif: string };

const clientMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bonjour'), role: z.enum(['ecran', 'poste']), cle: z.string().optional() }),
  z.object({
    type: z.literal('creer'),
    couleur: z.enum(COLORS),
    accessoire: z.enum(ACCESSORIES),
    mouvement: z.enum(Object.keys(MOVEMENTS) as [Movement, ...Movement[]]),
    pseudonyme: z.string().refine(isNickname),
  }),
  z.object({ type: z.literal('ouvrir'), code: z.string() }),
  z.object({ type: z.literal('modifier'), id: z.string(), programme: z.string() }),
]);

export type ClientMessage = z.infer<typeof clientMessage>;

export function parseClientMessage(raw: string): ClientMessage | undefined {
  try {
    return clientMessage.safeParse(JSON.parse(raw)).data;
  } catch {
    return undefined;
  }
}
