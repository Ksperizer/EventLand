/** JSON persistence of the scene. Writes are atomic: a crash never leaves half a file. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { z } from 'zod';
import { ACCESSORIES, COLORS } from '../../partage/domain/catalog.ts';
import type { Snapshot } from '../domain/scene.ts';

const snapshotSchema = z.object({
  characters: z.array(z.object({
    id: z.string(),
    code: z.string(),
    token: z.string(),
    nickname: z.string(),
    properties: z.object({
      couleur: z.enum(COLORS),
      accessoire: z.enum(ACCESSORIES),
      vitesse: z.number(),
      saut: z.number(),
      taille: z.number(),
    }),
    createdAt: z.number(),
    onStage: z.boolean(),
    enteredAt: z.number(),
    modifiedAt: z.number().optional(),
  })),
  counters: z.record(z.string(), z.object({ created: z.number(), modified: z.number() })),
});

/** Returns nothing when there is no usable save; a damaged one is set aside for inspection. */
export function loadSnapshot(file: string): Snapshot | undefined {
  let content: string;
  try {
    content = readFileSync(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  try {
    return snapshotSchema.parse(JSON.parse(content)) as Snapshot;
  } catch {
    renameSync(file, `${file}.invalide`);
    console.warn(`Sauvegarde illisible, mise de côté : ${file}.invalide`);
    return undefined;
  }
}

export function saveSnapshot(file: string, snapshot: Snapshot): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(snapshot));
  renameSync(`${file}.tmp`, file);
}
