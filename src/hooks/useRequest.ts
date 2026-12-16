import {useEffect, useState} from 'react';

type RequestState<T> =
  | {status: 'loading'}
  | {status: 'error'; error: unknown}
  | {status: 'success'; data: T};

export function useRequest<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RequestState<T>>({status: 'loading'});

  useEffect(() => {
    let current = true;
    load().then(
      (data) => {
        if (current) setState({status: 'success', data});
      },
      (error: unknown) => {
        if (current) setState({status: 'error', error});
      }
    );

    return () => {
      current = false;
    };
  }, [load, attempt]);

  function retry() {
    setState({status: 'loading'});
    setAttempt((previous) => previous + 1);
  }

  function setData(data: T) {
    setState({status: 'success', data});
  }

  return {state, retry, setData};
}
