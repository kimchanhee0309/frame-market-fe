"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api-client";

export function useAuthCooldown() {
  const [seconds, setSeconds] = useState(0);
  const retryAt = useRef(0);
  const waiting = seconds > 0;

  useEffect(() => {
    if (!waiting) return;

    const timer = window.setInterval(() => {
      const left = Math.ceil((retryAt.current - Date.now()) / 1000);

      setSeconds(Math.max(0, left));
    }, 500);

    return () => window.clearInterval(timer);
  }, [waiting]);

  function startCooldown(error: ApiError) {
    if (
      (error.status === 429 || error.status === 503) &&
      error.retryAfterSeconds
    ) {
      retryAt.current = Date.now() + error.retryAfterSeconds * 1000;

      setSeconds(error.retryAfterSeconds);
    }
  }

  return {
    seconds,
    waiting,
    startCooldown,
  };
}
