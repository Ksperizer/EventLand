/** The real socket behind `openLink`. */
import { openLink, type Link, type LinkOptions, type SocketLike } from './link.ts';

export const connectToServer = (options: Omit<LinkOptions, 'connect' | 'schedule'>): Link =>
  openLink({
    ...options,
    connect: () =>
      new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`) as SocketLike,
  });
