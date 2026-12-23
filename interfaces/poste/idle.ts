/** Returns home after a minute without anyone, with a ten-second warning. */
const WARNING_AFTER_S = 50;
const WARNING_S = 10;

/** Calls `onWarning` with the seconds left, or nothing when the warning ends. Returns "someone is there". */
export function watchInactivity(onWarning: (secondsLeft?: number) => void, onExpire: () => void): () => void {
  let idle = 0;
  setInterval(() => {
    idle += 1;
    if (idle < WARNING_AFTER_S) return;
    const left = WARNING_AFTER_S + WARNING_S - idle;
    if (left > 0) return onWarning(left);
    idle = 0;
    onWarning(undefined);
    onExpire();
  }, 1000);

  return () => {
    if (idle >= WARNING_AFTER_S) onWarning(undefined);
    idle = 0;
  };
}
