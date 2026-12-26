import { useCallback, useEffect, useRef, useState } from 'react';

/** Runs `load` whenever `key` changes, keeping the previous result on screen until the new one arrives. */
export function useLoad<T>(key: string, load: () => Promise<T>, everyMs?: number) {
  const [state, setState] = useState<{ data: T | null; error: Error | null; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  });
  const latest = useRef(load);
  const run = useRef(0);
  useEffect(() => {
    latest.current = load;
  });

  const reload = useCallback(async () => {
    const id = ++run.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await latest.current();
      if (id === run.current) setState({ data, error: null, loading: false });
    } catch (e) {
      if (id === run.current) setState((s) => ({ ...s, error: e as Error, loading: false }));
    }
  }, []);

  useEffect(() => {
    void reload();
    const timer = everyMs ? setInterval(reload, everyMs) : null;
    const counter = run;
    return () => {
      counter.current++;
      if (timer) clearInterval(timer);
    };
  }, [key, everyMs, reload]);

  return { ...state, reload };
}
