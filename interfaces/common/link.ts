/** WebSocket client that reconnects by itself, with a growing delay. */
import type { ClientMessage, ServerMessage } from '../../partage/protocol/messages.ts';

const FIRST_DELAY_MS = 500;
const MAX_DELAY_MS = 5000;

export interface SocketLike {
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
}

export interface LinkOptions {
  connect: () => SocketLike;
  /** Sent after every (re)connection; the server answers with the full state. */
  hello: ClientMessage;
  onMessage: (message: ServerMessage) => void;
  onStatus?: (online: boolean) => void;
  schedule?: (task: () => void, delayMs: number) => void;
}

export interface Link {
  /** Returns false when offline: nothing is queued. */
  send(message: ClientMessage): boolean;
  stop(): void;
}

export function openLink(options: LinkOptions): Link {
  const { connect, hello, onMessage, onStatus, schedule = (task, delay) => void setTimeout(task, delay) } = options;
  let socket: SocketLike;
  let online = false;
  let stopped = false;
  let delay = FIRST_DELAY_MS;

  const send = (message: ClientMessage): boolean => {
    if (online) socket.send(JSON.stringify(message));
    return online;
  };

  const open = (): void => {
    socket = connect();
    socket.onopen = () => {
      online = true;
      delay = FIRST_DELAY_MS;
      send(hello);
      onStatus?.(true);
    };
    socket.onmessage = ({ data }) => onMessage(JSON.parse(String(data)) as ServerMessage);
    socket.onclose = () => {
      online = false;
      if (stopped) return;
      onStatus?.(false);
      schedule(open, delay);
      delay = Math.min(delay * 2, MAX_DELAY_MS);
    };
  };

  open();
  return {
    send,
    stop: () => {
      stopped = true;
      socket.close();
    },
  };
}
