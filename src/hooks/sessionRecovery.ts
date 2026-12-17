import {createContext, useCallback, useRef, useState} from 'react';
import {ApiError} from '../data/apiFetch';

type WaitForSignIn = (error: unknown) => Promise<void> | undefined;

export const SessionRecoveryContext = createContext<{
  expired: boolean;
  capture: () => WaitForSignIn;
} | null>(null);

function createRecovery(onExpired: () => void) {
  let resume!: () => void;
  const signedIn = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let expired = false;

  return {
    waitForSignIn(error: unknown) {
      if (!(error instanceof ApiError) || error.status !== 401) return;
      if (!expired) {
        expired = true;
        onExpired();
      }
      return signedIn;
    },
    resume,
  };
}

export function useSessionRecovery() {
  const [expired, setExpired] = useState(false);
  const current = useRef<ReturnType<typeof createRecovery> | null>(null);

  // In-flight requests keep their original session so late responses cannot expire a new login.
  const capture = useCallback(() => {
    current.current ??= createRecovery(() => setExpired(true));
    return current.current.waitForSignIn;
  }, []);

  function resume() {
    current.current!.resume();
    current.current = null;
    setExpired(false);
  }

  return {expired, capture, resume};
}
