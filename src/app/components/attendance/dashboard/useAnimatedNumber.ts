import { useEffect, useRef, useState } from "react";

export function useAnimatedNumber(target: number, ms = 480) {
  const [n, setN] = useState(target);
  const currentRef = useRef(n);
  currentRef.current = n;

  useEffect(() => {
    const startVal = currentRef.current;
    const t0 = performance.now();
    let id = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const eased = 1 - (1 - p) ** 3;
      setN(Math.round(startVal + (target - startVal) * eased));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [target, ms]);

  return n;
}
