"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface Player {
  index: number;
  total: number;
  playing: boolean;
  speed: number;
  atStart: boolean;
  atEnd: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  restart: () => void;
  seek: (i: number) => void;
  setSpeed: (s: number) => void;
}

export const SPEEDS = [0.5, 1, 2, 4];

/**
 * Timeline player powering every exhibit: pause / step / rewind / speed.
 * `interval` is the ms per step at 1× speed.
 */
export function usePlayer(
  total: number,
  opts: { interval?: number; autoPlay?: boolean; loop?: boolean } = {},
): Player {
  const { interval = 2600, autoPlay = false, loop = false } = opts;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [speed, setSpeed] = useState(1);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const clamp = useCallback(
    (i: number) => Math.max(0, Math.min(total - 1, i)),
    [total],
  );

  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setIndex((i) => {
        if (i >= total - 1) {
          if (loop) return 0;
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, interval / speed);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, speed, interval, total, loop]);

  return useMemo<Player>(
    () => ({
      index,
      total,
      playing,
      speed,
      atStart: index === 0,
      atEnd: index >= total - 1,
      play: () => {
        // Restart from the top when pressing play at the end.
        setIndex((i) => (i >= total - 1 ? 0 : i));
        setPlaying(true);
      },
      pause: () => setPlaying(false),
      toggle: () =>
        setPlaying((p) => {
          if (!p) setIndex((i) => (i >= total - 1 ? 0 : i));
          return !p;
        }),
      next: () => {
        setPlaying(false);
        setIndex((i) => clamp(i + 1));
      },
      prev: () => {
        setPlaying(false);
        setIndex((i) => clamp(i - 1));
      },
      restart: () => {
        setPlaying(false);
        setIndex(0);
      },
      seek: (i) => {
        setPlaying(false);
        setIndex(clamp(i));
      },
      setSpeed,
    }),
    [index, total, playing, speed, clamp],
  );
}
