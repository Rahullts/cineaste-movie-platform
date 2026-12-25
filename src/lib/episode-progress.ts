"use client";

import * as React from "react";

const STORAGE_KEY = "cineaste:tv_episodes_watched:v1";
const SYNC_EVENT = "cineaste:episode_progress_changed";

export interface EpisodeWatchRecord {
  watchedAt: string;
  progressPct: number;
}

export type EpisodeWatchMap = Record<string, EpisodeWatchRecord>;

export function getEpisodeKey(tvId: number, seasonNumber: number, episodeNumber: number): string {
  return `tv:${tvId}:s${seasonNumber}:e${episodeNumber}`;
}

export function loadEpisodeProgress(): EpisodeWatchMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as EpisodeWatchMap) : {};
  } catch {
    return {};
  }
}

function saveEpisodeProgress(map: EpisodeWatchMap) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {}
}

export function useEpisodeProgress() {
  const [map, setMap] = React.useState<EpisodeWatchMap>({});

  React.useEffect(() => {
    setMap(loadEpisodeProgress());
    const sync = () => setMap(loadEpisodeProgress());
    window.addEventListener("storage", sync);
    window.addEventListener(SYNC_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(SYNC_EVENT, sync);
    };
  }, []);

  const isWatched = React.useCallback(
    (tvId: number, seasonNumber: number, episodeNumber: number) =>
      Boolean(map[getEpisodeKey(tvId, seasonNumber, episodeNumber)]),
    [map]
  );

  const toggleEpisode = React.useCallback(
    (tvId: number, seasonNumber: number, episodeNumber: number) => {
      const current = loadEpisodeProgress();
      const key = getEpisodeKey(tvId, seasonNumber, episodeNumber);
      let nextWatched = false;
      if (current[key]) {
        delete current[key];
      } else {
        current[key] = {
          watchedAt: new Date().toISOString(),
          progressPct: 100,
        };
        nextWatched = true;
      }
      saveEpisodeProgress(current);
      setMap({ ...current });
      return nextWatched;
    },
    []
  );

  const countSeasonWatched = React.useCallback(
    (tvId: number, seasonNumber: number, episodeNumbers: number[]) =>
      episodeNumbers.filter((ep) => Boolean(map[getEpisodeKey(tvId, seasonNumber, ep)])).length,
    [map]
  );

  return {
    map,
    isWatched,
    toggleEpisode,
    countSeasonWatched,
  };
}
