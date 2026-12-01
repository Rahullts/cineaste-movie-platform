export interface CastCredit {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
  cast_id?: number;
  credit_id?: string;
  known_for_department?: string | null;
}

export interface CrewCredit {
  id: number;
  name: string;
  department: string;
  job: string;
  profile_path: string | null;
  credit_id?: string;
}

export interface CategorizedCrewMember {
  id: number;
  name: string;
  jobs: string[];
  primaryJob: string;
  department: string;
  profile_path: string | null;
}

export interface CategorizedCrewGroup {
  key: string;
  role: string;
  priority: "primary" | "secondary";
  members: CategorizedCrewMember[];
}

export interface PersonFilmCredit {
  id: number;
  tmdb_id: number;
  title: string;
  overview: string;
  poster_path?: string;
  backdrop_path?: string;
  release_date: string;
  vote_average: number;
  vote_count: number;
  genre_ids: number[];
  popularity: number;
  original_language?: string;
  media_type?: "movie" | "tv";
  role_type: "cast" | "crew";
  character?: string;
  job?: string;
  department?: string;
  credit_id?: string;
  order?: number;
}

/**
 * Normalizes and sorts TMDB movie cast credits strictly by TMDB billing `order` ascending.
 * Preserves distinct people even with identical names and never fabricates missing characters.
 */
export function normalizeMovieCast(rawCast: unknown): CastCredit[] {
  if (!Array.isArray(rawCast)) return [];

  const withOrder = rawCast
    .map((item: any, idx: number) => {
      const id = Number(item?.id);
      const name = typeof item?.name === "string" ? item.name.trim() : "";
      if (!Number.isInteger(id) || id <= 0 || !name) return null;
      const rawOrder = Number(item?.order);
      const order = Number.isFinite(rawOrder) && rawOrder >= 0 ? rawOrder : idx + 10000;
      const character = typeof item?.character === "string" ? item.character.trim() : "";
      const profile_path =
        typeof item?.profile_path === "string" && item.profile_path.trim()
          ? item.profile_path.trim()
          : null;
      return {
        credit: {
          id,
          name,
          character,
          profile_path,
          order,
          ...(typeof item?.cast_id === "number" ? { cast_id: item.cast_id } : {}),
          ...(typeof item?.credit_id === "string" ? { credit_id: item.credit_id } : {}),
          ...(typeof item?.known_for_department === "string"
            ? { known_for_department: item.known_for_department }
            : {}),
        } satisfies CastCredit,
        order,
        idx,
      };
    })
    .filter(Boolean) as { credit: CastCredit; order: number; idx: number }[];

  withOrder.sort((a, b) => a.order - b.order || a.idx - b.idx);

  // Preserve distinct characters for same actor only if different, deduplicate exact duplicates
  const seen = new Set<string>();
  const result: CastCredit[] = [];
  for (const { credit } of withOrder) {
    const key = `${credit.id}::${credit.character.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(credit);
  }
  return result;
}

/**
 * Normalizes raw TMDB movie crew credits keeping exact person ID, department and credited job.
 */
export function normalizeMovieCrew(rawCrew: unknown): CrewCredit[] {
  if (!Array.isArray(rawCrew)) return [];
  const seen = new Set<string>();
  const result: CrewCredit[] = [];

  for (const item of rawCrew as any[]) {
    const id = Number(item?.id);
    const name = typeof item?.name === "string" ? item.name.trim() : "";
    if (!Number.isInteger(id) || id <= 0 || !name) continue;
    const job = typeof item?.job === "string" ? item.job.trim() : "";
    const department = typeof item?.department === "string" ? item.department.trim() : "";
    const profile_path =
      typeof item?.profile_path === "string" && item.profile_path.trim()
        ? item.profile_path.trim()
        : null;

    const dedupeKey = `${id}::${department.toLowerCase()}::${job.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    result.push({
      id,
      name,
      department: department || "Crew",
      job: job || department || "Crew",
      profile_path,
      ...(typeof item?.credit_id === "string" ? { credit_id: item.credit_id } : {}),
    });
  }

  return result;
}

interface CrewRule {
  key: string;
  role: string;
  priority: "primary" | "secondary";
  rankJob: (c: CrewCredit) => number; // lower = higher authority; Infinity = excluded
}

const eq = (a: string, b: string) => a.trim().toLowerCase() === b.toLowerCase();
const has = (src: string, re: RegExp) => re.test(src);

const CREW_CATEGORY_RULES: CrewRule[] = [
  {
    key: "director",
    role: "Director",
    priority: "primary",
    rankJob: (c) => (eq(c.job, "Director") ? 0 : Infinity),
  },
  {
    key: "writers",
    role: "Writers",
    priority: "primary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "screenplay" || j === "writer" || j === "screenstory" || j === "teleplay" || j === "author") return 0;
      if (j === "story" || j === "original story" || j === "adaptation" || j === "co-writer" || j === "scenario writer") return 1;
      if (j === "characters" || j === "novel" || j === "book" || j === "comic book" || j === "dialogue" || j === "screenplay adaptation") return 2;
      if (c.department === "Writing" && !j.includes("lyric")) return 3;
      if (j.includes("lyric")) return 4;
      return Infinity;
    },
  },
  {
    key: "producers",
    role: "Producers",
    priority: "primary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "producer") return 0;
      if (j === "executive producer") return 1;
      if (j === "co-producer") return 2;
      if (j === "line producer" || j === "supervising producer" || j === "associate producer") return 3;
      if (j === "co-executive producer" || j === "consulting producer") return 4;
      return Infinity;
    },
  },
  {
    key: "cinematography",
    role: "Cinematography",
    priority: "primary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "director of photography") return 0;
      if (j === "cinematographer" || j === "cinematography") return 1;
      if (j === "additional director of photography" || j === "additional photography") return 2;
      return Infinity;
    },
  },
  {
    key: "music",
    role: "Music",
    priority: "primary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "original music composer" || j === "composer" || j === "music" || j === "music director") return 0;
      if (j === "original score" || j === "background score" || j === "theme music composer" || j === "music producer") return 1;
      if (j === "songs" || j === "co-composer" || j === "additional music") return 2;
      return Infinity;
    },
  },
  {
    key: "editing",
    role: "Editing",
    priority: "primary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "editor" || j === "film editor") return 0;
      if (j === "supervising film editor" || j === "co-editor" || j === "additional editor") return 1;
      return Infinity;
    },
  },
  {
    key: "production_design",
    role: "Production Design",
    priority: "secondary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "production designer" || j === "production design") return 0;
      if (j === "co-production designer" || j === "assistant production designer") return 1;
      return Infinity;
    },
  },
  {
    key: "art_direction",
    role: "Art Direction",
    priority: "secondary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "supervising art director") return 0;
      if (j === "art direction" || j === "art director") return 1;
      if (j === "set decoration" || j === "set designer") return 2;
      if (j === "assistant art director" || j === "standby art director") return 3;
      return Infinity;
    },
  },
  {
    key: "costume",
    role: "Costume",
    priority: "secondary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "costume design" || j === "costume designer") return 0;
      if (j === "co-costume designer" || j === "costume supervisor") return 1;
      if (j === "assistant costume designer") return 2;
      return Infinity;
    },
  },
  {
    key: "sound",
    role: "Sound",
    priority: "secondary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "sound designer" || j === "supervising sound editor") return 0;
      if (j === "sound re-recording mixer" || j === "production sound mixer" || j === "sound director") return 1;
      if (j === "sound effects editor" || j === "sound editor" || j === "sound mixer" || j === "sound recordist") return 2;
      if (j === "music supervisor") return 3;
      if (c.department === "Sound" && !has(j, /music composer|music producer|composer|background score|playback singer/i)) return 4;
      return Infinity;
    },
  },
  {
    key: "visual_effects",
    role: "Visual Effects",
    priority: "secondary",
    rankJob: (c) => {
      const j = c.job.toLowerCase();
      if (j === "visual effects supervisor" || j === "vfx supervisor") return 0;
      if (j === "special effects supervisor" || j === "visual effects producer") return 1;
      if (j === "visual effects art director" || j === "visual effects coordinator") return 2;
      if (c.department === "Visual Effects") return 3;
      return Infinity;
    },
  },
];

/**
 * Categorizes normalized TMDB movie crew strictly using exact job & department rules.
 * Deduplicates members by unique TMDB person `id` (never by name) and combines multiple jobs
 * held by one person inside each category cleanly.
 */
export function categorizeMovieCrew(rawCrew: CrewCredit[]): CategorizedCrewGroup[] {
  const crew = normalizeMovieCrew(rawCrew);
  const groups: CategorizedCrewGroup[] = [];

  for (const rule of CREW_CATEGORY_RULES) {
    const rankedMatches: { credit: CrewCredit; rank: number; idx: number }[] = [];
    crew.forEach((c, idx) => {
      const rank = rule.rankJob(c);
      if (rank < Infinity) {
        rankedMatches.push({ credit: c, rank, idx });
      }
    });

    if (rankedMatches.length === 0) continue;

    rankedMatches.sort((a, b) => a.rank - b.rank || a.idx - b.idx);

    const byPersonId = new Map<number, { member: CategorizedCrewMember; bestRank: number }>();
    for (const { credit, rank } of rankedMatches) {
      const existing = byPersonId.get(credit.id);
      if (existing) {
        if (credit.job && !existing.member.jobs.includes(credit.job)) {
          existing.member.jobs.push(credit.job);
        }
        if (rank < existing.bestRank) {
          existing.bestRank = rank;
          existing.member.primaryJob = credit.job;
        }
      } else {
        byPersonId.set(credit.id, {
          bestRank: rank,
          member: {
            id: credit.id,
            name: credit.name,
            jobs: [credit.job],
            primaryJob: credit.job,
            department: credit.department,
            profile_path: credit.profile_path,
          },
        });
      }
    }

    const members = Array.from(byPersonId.values()).map((v) => v.member);
    if (members.length > 0) {
      groups.push({
        key: rule.key,
        role: rule.role,
        priority: rule.priority,
        members,
      });
    }
  }

  return groups;
}

/**
 * Produces an organized list of key + full crew ordered by core creative authority
 * rather than letting raw API order (Stunts / Grips / Set Dressers) lead.
 */
export function sortCrewByAuthority(rawCrew: CrewCredit[]): CrewCredit[] {
  const crew = normalizeMovieCrew(rawCrew);
  const scoreCrew = (c: CrewCredit): number => {
    for (let i = 0; i < CREW_CATEGORY_RULES.length; i++) {
      const r = CREW_CATEGORY_RULES[i].rankJob(c);
      if (r < Infinity) {
        return i * 10 + r;
      }
    }
    return 1000;
  };
  return [...crew].sort((a, b) => scoreCrew(a) - scoreCrew(b));
}

/**
 * Normalizes a person filmography credit from TMDB `/person/{id}/movie_credits` or `/combined_credits`.
 */
export function normalizePersonFilmCredit(
  item: any,
  roleType: "cast" | "crew"
): PersonFilmCredit | null {
  const tmdbId = Number(item?.tmdb_id || item?.id);
  const title =
    typeof item?.title === "string" && item.title.trim()
      ? item.title.trim()
      : typeof item?.name === "string" && item.name.trim()
      ? item.name.trim()
      : "";
  if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !title) return null;

  // Exclude talk shows / pure TV news episodes unless valid release title cleanly tagged
  const mediaType = item?.media_type === "tv" ? "tv" : "movie";
  const character =
    roleType === "cast" && typeof item?.character === "string"
      ? item.character.trim()
      : undefined;
  const job =
    roleType === "crew" && typeof item?.job === "string"
      ? item.job.trim()
      : undefined;
  const department =
    typeof item?.department === "string" && item.department.trim()
      ? item.department.trim()
      : roleType === "cast"
      ? "Acting"
      : undefined;

  return {
    id: tmdbId,
    tmdb_id: tmdbId,
    title,
    overview: typeof item?.overview === "string" ? item.overview : "",
    poster_path:
      typeof item?.poster_path === "string" && item.poster_path.trim()
        ? item.poster_path.trim()
        : undefined,
    backdrop_path:
      typeof item?.backdrop_path === "string" && item.backdrop_path.trim()
        ? item.backdrop_path.trim()
        : undefined,
    release_date:
      typeof item?.release_date === "string"
        ? item.release_date
        : typeof item?.first_air_date === "string"
        ? item.first_air_date
        : "",
    vote_average: Number(item?.vote_average) || 0,
    vote_count: Number(item?.vote_count) || 0,
    genre_ids: Array.isArray(item?.genre_ids) ? item.genre_ids : [],
    popularity: Number(item?.popularity) || 0,
    original_language:
      typeof item?.original_language === "string" ? item.original_language : undefined,
    media_type: mediaType,
    role_type: roleType,
    ...(character ? { character } : {}),
    ...(job ? { job } : {}),
    ...(department ? { department } : {}),
    ...(typeof item?.credit_id === "string" ? { credit_id: item.credit_id } : {}),
    ...(typeof item?.order === "number" ? { order: item.order } : {}),
  };
}
