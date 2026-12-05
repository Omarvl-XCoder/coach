"use client";

import { useEffect, useRef } from "react";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";

function formatNumber(value: number, separator: string) {
  const rounded = Math.round(value);
  if (!separator) return String(rounded);
  return rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

export function CountUp({
  to,
  from = 0,
  suffix = "",
  separator = ",",
  className = "",
}: {
  to: number;
  from?: number;
  suffix?: string;
  separator?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const motionValue = useMotionValue(shouldReduceMotion ? to : from);
  const springValue = useSpring(motionValue, {
    damping: 30,
    stiffness: 180,
    mass: 0.8,
  });

  useEffect(() => {
    if (shouldReduceMotion) {
      if (ref.current) {
        ref.current.textContent = `${formatNumber(to, separator)}${suffix}`;
      }
      return;
    }
    motionValue.set(to);
  }, [motionValue, separator, shouldReduceMotion, suffix, to]);

  useEffect(() => {
    const unsubscribe = springValue.on("change", (latest) => {
      if (ref.current) {
        ref.current.textContent = `${formatNumber(latest, separator)}${suffix}`;
      }
    });
    return unsubscribe;
  }, [separator, springValue, suffix]);

  return (
    <span ref={ref} className={`metric-num ${className}`}>
      {formatNumber(shouldReduceMotion ? to : from, separator)}
      {suffix}
    </span>
  );
}