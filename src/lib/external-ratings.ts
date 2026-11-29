export interface ExternalRatingItem {
  source: "IMDb" | "Letterboxd";
  shortLabel: "IMDb" | "LB";
  score: number;
  formatted: string;
}

export interface VerifiedExternalRatings {
  imdb: number | null;
  letterboxd: number | null;
  primary: ExternalRatingItem | null;
  all: ExternalRatingItem[];
}

interface ExternalRatingSourceInput {
  imdb_rating?: number | null;
  letterboxd_rating?: number | null;
}

/**
 * Extracts verified IMDb and Letterboxd ratings when genuine numeric data is present.
 * Never invents, estimates, or falls back to TMDB vote_average.
 */
export function getVerifiedExternalRatings(
  movie?: ExternalRatingSourceInput | null
): VerifiedExternalRatings {
  const rawImdb = movie?.imdb_rating;
  const imdb =
    typeof rawImdb === "number" &&
    Number.isFinite(rawImdb) &&
    rawImdb > 0 &&
    rawImdb <= 10
      ? rawImdb
      : null;

  const rawLb = movie?.letterboxd_rating;
  const letterboxd =
    typeof rawLb === "number" &&
    Number.isFinite(rawLb) &&
    rawLb > 0 &&
    rawLb <= 10
      ? rawLb
      : null;

  const all: ExternalRatingItem[] = [];
  if (imdb !== null) {
    all.push({
      source: "IMDb",
      shortLabel: "IMDb",
      score: imdb,
      formatted: imdb.toFixed(1),
    });
  }
  if (letterboxd !== null) {
    all.push({
      source: "Letterboxd",
      shortLabel: "LB",
      score: letterboxd,
      formatted: letterboxd.toFixed(1),
    });
  }

  return {
    imdb,
    letterboxd,
    primary: all[0] ?? null,
    all,
  };
}
