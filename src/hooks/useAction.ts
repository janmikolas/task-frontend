import {useEffect, useRef, useState} from 'react';

export function useAction() {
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
    running.current = true;
    setPending(true);
    setError(null);
    try {
      const value = await action();
      if (mounted.current) onSuccess(value);
    } catch (failure) {
      if (mounted.current) setError(failure);
    } finally {
      running.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return {pending, error, run, clearError: () => setError(null)};
}
