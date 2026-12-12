"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VizStep } from "@/lib/types";

export function useStepPlayer(steps: VizStep[]) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [steps]);

  const step = steps[Math.min(index, Math.max(0, steps.length - 1))];

  const next = useCallback(() => {
    setIndex((i) => Math.min(i + 1, stepsRef.current.length - 1));
  }, []);

  const prev = useCallback(() => {
    setIndex((i) => Math.max(i - 1, 0));
    setPlaying(false);
  }, []);

  const reset = useCallback(() => {
    setIndex(0);
    setPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    setPlaying((p) => {
      if (!p && index >= stepsRef.current.length - 1) {
        setIndex(0);
        return true;
      }
      return !p;
    });
  }, [index]);

  useEffect(() => {
    if (!playing) return;
    const delay = Math.max(180, 900 / speed);
    const id = window.setInterval(() => {
      setIndex((i) => {
        if (i >= stepsRef.current.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, delay);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  return { index, step, playing, speed, setSpeed, next, prev, reset, togglePlay, stepCount: steps.length };
}
