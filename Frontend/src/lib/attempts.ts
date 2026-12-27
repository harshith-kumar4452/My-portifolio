import { useCallback, useEffect, useRef, useState } from "react";

/** Graphics cards restart now and then, and take what they have drawn with them. How often something is built. */
const TRIES = 3;

/** Which attempt this is, and a way to ask for the next one. It comes after a pause, and not at all once there have been enough. */
export function useAttempts(): [number, () => void] {
  const [attempt, setAttempt] = useState(1), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const again = useCallback(() => {
    clearTimeout(timer.current);
    if (attempt < TRIES) timer.current = setTimeout(() => setAttempt(attempt + 1), attempt * 1500);
  }, [attempt]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [attempt, again];
}
