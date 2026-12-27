import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';

import { type Frame, nearest } from '@/lib/frames';

const TICK = 90;
const HEAD_START = 10;

/** Plays `frames` in a loop, downloading ahead and never skipping to a picture that isn't there yet. */
export function usePlayback(frames: Frame[], time: number | null, setTime: (t: number) => void) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const painted = useRef(true);
  const latest = useRef({ time, setTime });
  useEffect(() => {
    latest.current = { time, setTime };
  });

  useEffect(() => {
    const n = frames.length;
    if (!playing || n < 2) return;
    let stop = false;
    let at = nearest(frames, latest.current.time);
    if (at >= n - 1) at = 0;
    const first = at;
    const ok = new Array<boolean | undefined>(n);
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (!stop && next < n) {
        const i = (first + next++) % n;
        ok[i] = await Image.prefetch(frames[i].url, 'disk').catch(() => false);
        done++;
        if (stop) return;
        setProgress(done / n);
        if (done === n && !ok.some(Boolean)) {
          setFailed(true);
          setPlaying(false);
        }
      }
    };
    for (let k = 0; k < 5; k++) void worker();

    let since = 0;
    let started = false;
    const timer = setInterval(() => {
      since += TICK;
      if (!started && done < Math.min(HEAD_START, n)) return;
      // Wait for the last picture to appear, but not for ever.
      if (started && !painted.current && since < 1500) return;
      let to = started ? at + 1 : at;
      while (to < n && ok[to] === false) to++;
      if (to >= n) {
        if (since < 900) return; // hold the last picture a moment before looping
        to = ok.findIndex(Boolean);
      }
      if (to < 0 || !ok[to]) return;
      started = true;
      at = to;
      since = 0;
      painted.current = false;
      latest.current.setTime(frames[to].time);
    }, TICK);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [playing, frames]);

  const onPainted = useCallback(() => {
    painted.current = true;
  }, []);
  const toggle = useCallback(() => {
    setFailed(false);
    setProgress(0);
    setPlaying((p) => !p);
  }, []);
  const pause = useCallback(() => setPlaying(false), []);
  return { playing, progress, failed, toggle, pause, onPainted };
}
