import {useContext, useEffect, useState} from 'react';
import {SessionRecoveryContext} from './sessionRecovery';

type RequestState<T> =
  | {status: 'loading'}
  | {status: 'error'; error: unknown}
  | {status: 'success'; data: T};

export function useRequest<T>(load: () => Promise<T>) {
  const captureSession = useContext(SessionRecoveryContext)?.capture;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RequestState<T>>({status: 'loading'});

  useEffect(() => {
    let current = true;
    const waitForSignIn = captureSession?.();
    load().then(
      (data) => {
        if (current) setState({status: 'success', data});
      },
      (error: unknown) => {
        if (!current) return;
        const signedIn = waitForSignIn?.(error);
        if (signedIn) {
          void signedIn.then(() => {
            if (current) setAttempt((previous) => previous + 1);
          });
        } else {
          setState({status: 'error', error});
        }
      }
    );

    return () => {
      current = false;
    };
  }, [load, attempt, captureSession]);

  function retry() {
    setState({status: 'loading'});
    setAttempt((previous) => previous + 1);
  }

  function setData(data: T) {
    setState({status: 'success', data});
  }

  return {state, retry, setData};
}
