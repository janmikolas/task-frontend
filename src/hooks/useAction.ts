import {useContext, useEffect, useRef, useState} from 'react';
import {SessionRecoveryContext} from './sessionRecovery';

export function useAction() {
  const captureSession = useContext(SessionRecoveryContext)?.capture;
  const mounted = useRef(false);
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function run<T>(action: () => Promise<T>, onSuccess: (value: T) => void) {
    if (running.current) return;
    const waitForSignIn = captureSession?.();
    running.current = true;
    setPending(true);
    setError(null);
    try {
      const value = await action();
      if (mounted.current) onSuccess(value);
    } catch (failure) {
      if (mounted.current && !waitForSignIn?.(failure)) setError(failure);
    } finally {
      running.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return {pending, error, run, clearError: () => setError(null)};
}
