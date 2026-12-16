"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { SEASONS, seasonFor, type Season } from "../../lib/season";

/** How long the pond stays in one season before moving to the next. */
const SEASON_SECONDS = 30;

type SeasonContextType = {
  /** Season being shown; null until mounted, since the page is prerendered. */
  season: Season | null;
};

const SeasonContext = createContext<SeasonContextType | null>(null);

/** Starts on today's real season, then moves through the others on its own. */
export default function SeasonProvider({ children }: { children: React.ReactNode }) {
  const [season, setSeason] = useState<Season | null>(null);

  useEffect(() => {
    setSeason(seasonFor());
    // Visitors who asked for less motion stay on today's season
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setSeason((s) => SEASONS[(SEASONS.indexOf(s ?? seasonFor()) + 1) % SEASONS.length]);
    }, SEASON_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <SeasonContext.Provider value={{ season }}>{children}</SeasonContext.Provider>;
}

export function useSeason() {
  const context = useContext(SeasonContext);
  if (!context) throw new Error("useSeason must be used within a SeasonProvider");
  return context;
}
