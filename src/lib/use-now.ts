"use client";

import { useEffect, useState } from "react";

/** The visitor's clock, or null on the server and for the first paint, so both render the same. */
export function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  return now;
}
