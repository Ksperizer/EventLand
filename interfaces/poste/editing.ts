/** One visitor editing one program: validates, previews and sends it. */
import type { Properties } from '../../partage/domain/catalog.ts';
import { changedLines, formatProgram, parseProgram } from '../../partage/domain/program.ts';
import type { ClientMessage, PublicCharacter } from '../../partage/protocol/messages.ts';

export const APPLY_DELAY_MS = 400;

export interface Feedback {
  kind: 'ok' | 'notice' | 'error' | 'offline';
  messages: string[];
}

export interface EditingPorts {
  send(message: ClientMessage): boolean;
  preview(properties: Properties): void;
  feedback(feedback: Feedback): void;
}

export class Editing {
  readonly #id: string;
  readonly #original: Properties;
  readonly #ports: EditingPorts;
  #applied: Properties;
  #unsent: string | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor({ id, proprietes }: PublicCharacter, ports: EditingPorts) {
    this.#id = id;
    this.#original = proprietes;
    this.#applied = proprietes;
    this.#ports = ports;
  }

  type(source: string): void {
    this.close();
    this.#timer = setTimeout(() => this.#apply(source), APPLY_DELAY_MS);
  }

  /** Returns the program to show in the editor. */
  undo(): string {
    this.close();
    const program = formatProgram(this.#original);
    this.#apply(program);
    return program;
  }

  reconnected(): void {
    if (this.#unsent !== undefined) this.#send(this.#unsent);
  }

  close(): void {
    clearTimeout(this.#timer);
  }

  #apply(source: string): void {
    const result = parseProgram(source, this.#applied);
    if (!result.ok) {
      this.#ports.feedback({ kind: 'error', messages: result.errors.map((error) => error.message) });
      return;
    }
    const changed = changedLines(this.#applied, result.properties).length > 0;
    this.#applied = result.properties;
    if (changed) {
      this.#ports.preview(result.properties);
      if (!this.#send(source)) return;
    }
    const messages = result.notices.map((notice) => notice.message);
    this.#ports.feedback({ kind: messages.length > 0 ? 'notice' : 'ok', messages });
  }

  #send(programme: string): boolean {
    const sent = this.#ports.send({ type: 'modifier', id: this.#id, programme });
    this.#unsent = sent ? undefined : programme;
    if (!sent) {
      this.#ports.feedback({ kind: 'offline', messages: ['Connexion perdue : ta modification partira toute seule.'] });
    }
    return sent;
  }
}

/** Where the value of "vitesse" sits, to select and highlight it. */
export function speedValueRange(source: string): { start: number; end: number; line: number } | undefined {
  const match = /^([ \t]*vitesse[ \t]*=[ \t]*)([^\s;/]+)/m.exec(source);
  if (!match) return undefined;
  const start = match.index + match[1]!.length;
  return { start, end: start + match[2]!.length, line: source.slice(0, match.index).split('\n').length - 1 };
}
