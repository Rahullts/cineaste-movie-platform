import type { LandingCatalogBundle } from "@/lib/landing-catalog";
import type { Movie } from "@/types";

export interface FlagshipFilm {
  id: number;
  media_type: "movie" | "tv";
  title: string;
  year: string;
  runtime?: number;
  seasons?: number;
  lang: string;
  director: string;
  genres: string[];
  rgb: [number, number, number];
  realms: string[];
  overview: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  imdb_rating?: number | null;
  letterboxd_rating?: number | null;
}

export const LANDING_CACHE_KEY = "cineaste:landing:catalog_cache:v2";
const LEGACY_LANDING_CACHE_KEY = "cineaste:landing:catalog_cache:v1";
export const PASS_PREFS_KEY = "cineaste:landing:pass_prefs:v1";
export const LANDING_RATINGS_KEY = "cineaste:landing:star_ratings:v1";

export const IMG_W500 = "https://image.tmdb.org/t/p/w500";
export const IMG_W1280 = "https://image.tmdb.org/t/p/w1280";

export const getFilmKey = (m: Pick<FlagshipFilm, "media_type" | "id">): string =>
  `${m.media_type}:${m.id}`;

export const HERO_KEYS = [
  "movie:693134",
  "movie:299536",
  "movie:743563",
  "movie:157336",
  "movie:496243",
  "movie:335984",
  "movie:410331",
];

export const SWATCH_KEYS = [
  "movie:693134",
  "movie:157336",
  "movie:743563",
  "movie:335984",
  "movie:410331",
  "movie:496243",
  "tv:95396",
  "tv:126308",
];

export const FINISHES = {
  gold: {
    label: "Obsidian Gold",
    accent: "#D8BE94",
    bg: "linear-gradient(135deg, #1A160E 0%, #07080B 55%, #1E180F 100%)",
    sheen: "rgba(216,190,148,0.34)",
  },
  platinum: {
    label: "Liquid Platinum",
    accent: "#E4E8F0",
    bg: "linear-gradient(135deg, #161A22 0%, #07080B 55%, #1A1F29 100%)",
    sheen: "rgba(228,232,240,0.32)",
  },
  crimson: {
    label: "35mm Crimson",
    accent: "#E05A5A",
    bg: "linear-gradient(135deg, #1E0F12 0%, #07080B 55%, #241015 100%)",
    sheen: "rgba(224,90,90,0.34)",
  },
} as const;

export type FinishId = keyof typeof FINISHES;
export type RealmId = "blockbusters" | "indian" | "scifi" | "world" | "series";
export type GalleryMode = "carousel" | "corridor" | "matrix";

/**
 * 24-title curated catalog (zero hardcoded TMDB vote_average scores — verified
 * IMDb ratings hydrate live via /api/ratings when online, and metadata works
 * completely offline with bespoke inline SVG plates).
 */
export const BASE_CATALOG: FlagshipFilm[] = [
  {
    id: 693134,
    media_type: "movie",
    title: "Dune: Part Two",
    year: "2024",
    runtime: 166,
    lang: "English",
    director: "Denis Villeneuve",
    genres: ["Sci-Fi", "Drama"],
    rgb: [216, 165, 102],
    realms: ["blockbusters", "scifi"],
    poster_path: "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg",
    backdrop_path: "/24Ov8wnusgnzXwjV1eDm0Lzo5da.jpg",
    overview:
      "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
  },
  {
    id: 299536,
    media_type: "movie",
    title: "Avengers: Infinity War",
    year: "2018",
    runtime: 149,
    lang: "English",
    director: "Anthony & Joe Russo",
    genres: ["Action", "Sci-Fi"],
    rgb: [168, 128, 214],
    realms: ["blockbusters"],
    poster_path: "/7WsyChQLEftFiDOVTGkv3hFpyyt.jpg",
    backdrop_path: "/mDfJG3LC3Dqb67AZ52x3Z0jU0uB.jpg",
    overview:
      "The Avengers and their allies must be willing to sacrifice all in an attempt to defeat the powerful Thanos.",
  },
  {
    id: 157336,
    media_type: "movie",
    title: "Interstellar",
    year: "2014",
    runtime: 169,
    lang: "English",
    director: "Christopher Nolan",
    genres: ["Sci-Fi", "Drama"],
    rgb: [130, 168, 214],
    realms: ["scifi", "blockbusters"],
    poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdrop_path: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    overview:
      "As Earth becomes uninhabitable, a former pilot leads a crew through a wormhole near Saturn in search of a new home.",
  },
  {
    id: 335984,
    media_type: "movie",
    title: "Blade Runner 2049",
    year: "2017",
    runtime: 164,
    lang: "English",
    director: "Denis Villeneuve",
    genres: ["Sci-Fi", "Mystery"],
    rgb: [224, 142, 82],
    realms: ["scifi", "world"],
    poster_path: "/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg",
    backdrop_path: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
    overview:
      "Officer K unearths a long-buried secret that leads him on a solitary quest to find former blade runner Rick Deckard.",
  },
  {
    id: 27205,
    media_type: "movie",
    title: "Inception",
    year: "2010",
    runtime: 148,
    lang: "English",
    director: "Christopher Nolan",
    genres: ["Sci-Fi", "Action"],
    rgb: [138, 174, 214],
    realms: ["scifi", "blockbusters"],
    poster_path: "/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
    backdrop_path: "/s3TBrRGB1iav7gFOCNx3H31MoES.jpg",
    overview:
      "A skilled thief who steals secrets through dream-sharing technology is given the inverse task of planting an idea.",
  },
  {
    id: 329865,
    media_type: "movie",
    title: "Arrival",
    year: "2016",
    runtime: 116,
    lang: "English",
    director: "Denis Villeneuve",
    genres: ["Sci-Fi", "Drama"],
    rgb: [176, 184, 196],
    realms: ["scifi"],
    poster_path: "/x2FJsf1ElAgr63Y3PNPtJrcmpoe.jpg",
    backdrop_path: "/8MUZz7oPXQftFTslZpRP3CVMOoq.jpg",
    overview:
      "A linguist works with the military to communicate with alien lifeforms after twelve mysterious spacecraft appear around the world.",
  },
  {
    id: 743563,
    media_type: "movie",
    title: "Vikram",
    year: "2022",
    runtime: 175,
    lang: "Tamil",
    director: "Lokesh Kanagaraj",
    genres: ["Action", "Thriller"],
    rgb: [216, 114, 78],
    realms: ["indian", "blockbusters"],
    poster_path: "/774UV1aCURb4s4JfEFg3IEMu5Zj.jpg",
    backdrop_path: "/dkIX4dSMuVqjfrPGunBJUR7K3LQ.jpg",
    overview:
      "A black-ops investigator discovers a string of masked murders is a covert war against a ruthless narcotics syndicate.",
  },
  {
    id: 410331,
    media_type: "movie",
    title: "Vada Chennai",
    year: "2018",
    runtime: 164,
    lang: "Tamil",
    director: "Vetrimaaran",
    genres: ["Crime", "Drama"],
    rgb: [118, 158, 206],
    realms: ["indian", "world"],
    poster_path: "/tl3WcNY41um1OOsjr3z6eqK31yN.jpg",
    backdrop_path: "/m6VG14fAMqrvsXBoRlMVS38AFhr.jpg",
    overview:
      "A gifted carrom player from North Madras is drawn into a three-decade dockland turf war among rival crime lords.",
  },
  {
    id: 1069945,
    media_type: "movie",
    title: "Manjummel Boys",
    year: "2024",
    runtime: 135,
    lang: "Malayalam",
    director: "Chidambaram",
    genres: ["Thriller", "Drama"],
    rgb: [124, 168, 186],
    realms: ["indian"],
    poster_path: "/bswrtewwthpsh6nABiqKevU4UBI.jpg",
    backdrop_path: "/zGsHpuMN412VyzJZZnQeq4lMdjF.jpg",
    overview:
      "Friends from Kochi face a desperate rescue mission when one falls into the treacherous Guna Caves of Kodaikanal.",
  },
  {
    id: 579974,
    media_type: "movie",
    title: "RRR",
    year: "2022",
    runtime: 187,
    lang: "Telugu",
    director: "S. S. Rajamouli",
    genres: ["Action", "Drama"],
    rgb: [218, 128, 86],
    realms: ["indian", "blockbusters"],
    poster_path: "/wE0I6efAW4cDDmZQWtwZMOW44EJ.jpg",
    backdrop_path: "/i0Y0wP8H6SRgjr6QmuwbtQbS24D.jpg",
    overview:
      "Two legendary Indian revolutionaries forge an unbreakable bond before fighting for their country in 1920s Delhi.",
  },
  {
    id: 1118224,
    media_type: "movie",
    title: "Maharaja",
    year: "2024",
    runtime: 141,
    lang: "Tamil",
    director: "Nithilan Saminathan",
    genres: ["Thriller", "Crime"],
    rgb: [212, 132, 92],
    realms: ["indian"],
    poster_path: "/s0m4TM1XRAftQStgKpw024RvkJo.jpg",
    backdrop_path: "/ot1UteJ1TL3xWuhkLRNzBULw4KJ.jpg",
    overview:
      "A quiet barber seeks vengeance after his home is burglarized, telling police his Lakshmi has been taken.",
  },
  {
    id: 20453,
    media_type: "movie",
    title: "3 Idiots",
    year: "2009",
    runtime: 170,
    lang: "Hindi",
    director: "Rajkumar Hirani",
    genres: ["Comedy", "Drama"],
    rgb: [214, 178, 114],
    realms: ["indian"],
    poster_path: "/66A9MqXOyVFCssoloscw79z8Tew.jpg",
    backdrop_path: "/u7kuUaySqXBVAtqEl9vkTkAzHV9.jpg",
    overview:
      "Two friends embark on a quest for a lost college companion who inspired them to think differently.",
  },
  {
    id: 496243,
    media_type: "movie",
    title: "Parasite",
    year: "2019",
    runtime: 132,
    lang: "Korean",
    director: "Bong Joon-ho",
    genres: ["Thriller", "Drama"],
    rgb: [108, 184, 146],
    realms: ["world"],
    poster_path: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
    backdrop_path: "/hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg",
    overview:
      "The unemployed Kim family infiltrates the household of the affluent Parks, triggering an escalating clash of class.",
  },
  {
    id: 670,
    media_type: "movie",
    title: "Oldboy",
    year: "2003",
    runtime: 120,
    lang: "Korean",
    director: "Park Chan-wook",
    genres: ["Thriller", "Mystery"],
    rgb: [198, 108, 118],
    realms: ["world"],
    poster_path: "/pWDtjs568ZfOTMbURQBYuT4Qxka.jpg",
    backdrop_path: "/rwf5SUTiEsmfkXAgy15R0UtJUtv.jpg",
    overview:
      "After fifteen unexplained years in captivity, Oh Dae-su has five days to uncover his captor’s motive.",
  },
  {
    id: 129,
    media_type: "movie",
    title: "Spirited Away",
    year: "2001",
    runtime: 125,
    lang: "Japanese",
    director: "Hayao Miyazaki",
    genres: ["Animation", "Fantasy"],
    rgb: [116, 168, 224],
    realms: ["world"],
    poster_path: "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg",
    backdrop_path: "/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg",
    overview:
      "Ten-year-old Chihiro wanders into a glowing spirit realm where she must work inside a bathhouse to free her parents.",
  },
  {
    id: 843,
    media_type: "movie",
    title: "In the Mood for Love",
    year: "2000",
    runtime: 98,
    lang: "Cantonese",
    director: "Wong Kar-wai",
    genres: ["Romance", "Drama"],
    rgb: [212, 98, 114],
    realms: ["world"],
    poster_path: "/8BgGbbWiLNhPtkMkN0gGTnbtvBv.jpg",
    backdrop_path: "/ffQFnAUm2Uu4RU0nijpjPRf9TBT.jpg",
    overview:
      "Two neighbors in 1962 Hong Kong form an achingly restrained bond after suspecting their spouses of infidelity.",
  },
  {
    id: 11423,
    media_type: "movie",
    title: "Memories of Murder",
    year: "2003",
    runtime: 131,
    lang: "Korean",
    director: "Bong Joon-ho",
    genres: ["Crime", "Thriller"],
    rgb: [188, 174, 134],
    realms: ["world"],
    poster_path: "/jcgUjx1QcupGzjntTVlnQ15lHqy.jpg",
    backdrop_path: "/6Kn6qW3an3DkPl3MahWemTzrjCt.jpg",
    overview:
      "In 1986 rural Korea, detectives struggle against rain and uncertainty to track the nation’s first serial killer.",
  },
  {
    id: 666277,
    media_type: "movie",
    title: "Past Lives",
    year: "2023",
    runtime: 106,
    lang: "English",
    director: "Celine Song",
    genres: ["Romance", "Drama"],
    rgb: [148, 166, 206],
    realms: ["world"],
    poster_path: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
    backdrop_path: "/7HR38hMBl23lf38MAN63y4pKsHz.jpg",
    overview:
      "Two deeply connected childhood sweethearts reunite in New York twenty years after emigration pulled them apart.",
  },
  {
    id: 1396,
    media_type: "tv",
    title: "Breaking Bad",
    year: "2008",
    runtime: 48,
    seasons: 5,
    lang: "English",
    director: "Vince Gilligan",
    genres: ["Crime", "Drama"],
    rgb: [204, 182, 96],
    realms: ["series"],
    poster_path: "/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg",
    backdrop_path: "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
    overview:
      "A chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing methamphetamine to secure his family’s future.",
  },
  {
    id: 95396,
    media_type: "tv",
    title: "Severance",
    year: "2022",
    runtime: 50,
    seasons: 2,
    lang: "English",
    director: "Dan Erickson",
    genres: ["Sci-Fi", "Mystery"],
    rgb: [78, 198, 184],
    realms: ["series", "scifi"],
    poster_path: "/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg",
    backdrop_path: "/ixgFmf1X59PUZam2qbAfskx2gQr.jpg",
    overview:
      "Mark leads a team of Lumon office workers whose memories have been surgically divided between work and personal life.",
  },
  {
    id: 70523,
    media_type: "tv",
    title: "Dark",
    year: "2017",
    runtime: 54,
    seasons: 3,
    lang: "German",
    director: "Baran bo Odar",
    genres: ["Sci-Fi", "Mystery"],
    rgb: [186, 172, 108],
    realms: ["series", "scifi"],
    poster_path: "/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
    backdrop_path: "/3jDXL4Xvj3AzDOF6UH1xeyHW8MH.jpg",
    overview:
      "A missing child sets four families in the German town of Winden on a frantic hunt for answers across three generations.",
  },
  {
    id: 46648,
    media_type: "tv",
    title: "True Detective",
    year: "2014",
    runtime: 58,
    seasons: 4,
    lang: "English",
    director: "Nic Pizzolatto",
    genres: ["Crime", "Mystery"],
    rgb: [178, 164, 128],
    realms: ["series"],
    poster_path: "/cuV2O5ZyDLHSOWzg3nLVljp1ubw.jpg",
    backdrop_path: "/v8YFr8BbU9qsO8PYIulzTeM6Qk.jpg",
    overview:
      "Seasonal anthology series in which police investigations unearth the personal and professional secrets of those involved.",
  },
  {
    id: 126308,
    media_type: "tv",
    title: "Shōgun",
    year: "2024",
    runtime: 60,
    seasons: 1,
    lang: "Japanese",
    director: "Rachel Kondo",
    genres: ["Drama", "Action"],
    rgb: [204, 108, 96],
    realms: ["series", "world"],
    poster_path: "/7O4iVfOMQmdCSxhOg1WnzG1AgYT.jpg",
    backdrop_path: "/bwSmgmd90hCWwqOKQYTEraeOZhJ.jpg",
    overview:
      "In feudal Japan of 1600, Lord Yoshii Toranaga fights for survival as his enemies on the Council of Regents unite against him.",
  },
  {
    id: 87108,
    media_type: "tv",
    title: "Chernobyl",
    year: "2019",
    runtime: 60,
    seasons: 1,
    lang: "English",
    director: "Craig Mazin",
    genres: ["Drama", "History"],
    rgb: [132, 168, 152],
    realms: ["series"],
    poster_path: "/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg",
    backdrop_path: "/900tHlUYUkp7Ol04XFSoAaEIXcT.jpg",
    overview:
      "The true story of one of the worst man-made catastrophes in history and the brave scientists who prevented a wider disaster.",
  },
];

export const PILLAR_DATA = [
  {
    num: "01 · DISCOVERY ENGINE",
    title: "Deep Movie & Series Discovery",
    desc: "Go beyond generic trending rows. Explore curated realms across Tamil, Malayalam, Hindi, Korean, Japanese, and Hollywood cinema with instant ⌘K search, voice lookup, full cast profiles, and HD trailers.",
    eyebrow: "PILLAR 01 · DEEP DISCOVERY",
    tag: "⌘K + VOICE + 5 REALMS",
    highlights: [
      "Instant ⌘K command palette & 9-bar voice lookup across 1M+ TMDB titles.",
      "Dedicated Indian Cinema (Tamil, Malayalam, Telugu, Hindi) & World Auteur realms.",
      "Full cast portraits, official HD YouTube trailers & similar film links in one click.",
    ],
  },
  {
    num: "02 · TRACKING & DIARY",
    title: "Smart Watchlist & Screening Diary",
    desc: "Save recommendations in one tap before you forget them. Mark films watched, log viewing dates, write spoiler-protected reviews, and keep an effortless chronological diary of every screening.",
    eyebrow: "PILLAR 02 · WATCHLIST & DIARY",
    tag: "1-TAP LOGGING",
    highlights: [
      "Save any recommendation into your prioritized Watchlist before you forget it.",
      "Flip films from Watchlist to Diary with 1-click checkoff & 5-star scoring.",
      "Write spoiler-protected notes that stay organized in a clean chronological timeline.",
    ],
  },
  {
    num: "03 · PERSONAL ANALYTICS",
    title: "Living Cinema Taste DNA",
    desc: "As you watch and rate, CINÉASTE maps your personal film identity — revealing your dominant genres, regional cinema balance, average rating curve, and signature all-time favorites.",
    eyebrow: "PILLAR 03 · LIVING TASTE DNA",
    tag: "AUTOMATIC ANALYTICS",
    highlights: [
      "Automatically calculates your dominant genres & regional cinema balance.",
      "Visualizes your personal rating curve & highlights your signature all-time four.",
      "Updates in real time as you log, rate, and favorite films across the platform.",
    ],
  },
  {
    num: "04 · CURATION & OWNERSHIP",
    title: "Custom Collections & Private Vaults",
    desc: "Curate your own thematic shelves — from Midnight Thrillers to Directors Who Changed You — backed up safely with instant JSON/CSV export and cloud sync across devices.",
    eyebrow: "PILLAR 04 · CUSTOM VAULTS",
    tag: "JSON / CSV EXPORT",
    highlights: [
      "Build thematic shelves — from Midnight Thrillers to Favorite Directors.",
      "Your archive belongs to you: export your complete vault to JSON or CSV anytime.",
      "Synced cleanly across desktop and mobile with zero ads or tracking clutter.",
    ],
  },
] as const;

export const REALM_TABS: { id: RealmId; label: string }[] = [
  { id: "blockbusters", label: "Blockbusters" },
  { id: "indian", label: "Indian Mass & Craft" },
  { id: "scifi", label: "Sci-Fi & Mind-Bending" },
  { id: "world", label: "World Auteurs" },
  { id: "series", label: "Prestige Series" },
];

export const GALLERY_MODE_TABS: { id: GalleryMode; label: string }[] = [
  { id: "carousel", label: "3D Carousel" },
  { id: "corridor", label: "Depth Corridor" },
  { id: "matrix", label: "Levitation Matrix" },
];

export function fallbackPlateSvg(
  title: string,
  year?: string,
  kind: "poster" | "backdrop" = "poster",
  showText = true
): string {
  const safe = (title || "CINÉASTE")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .slice(0, kind === "backdrop" ? 42 : 24);
  const w = kind === "backdrop" ? 960 : 320;
  const h = kind === "backdrop" ? 540 : 480;
  const backdropText = showText
    ? `<text x="56" y="476" fill="#D8BE94" font-family="monospace" font-size="16" letter-spacing="3">${year || "ARCHIVE"}</text><text x="56" y="446" fill="#F5F2EB" font-family="sans-serif" font-weight="700" font-size="38">${safe}</text>`
    : "";
  const posterText = showText
    ? `<text x="24" y="42" fill="#D8BE94" font-family="monospace" font-size="14" letter-spacing="2">${year || "ARCHIVE"}</text><text x="24" y="434" fill="#F5F2EB" font-family="sans-serif" font-weight="600" font-size="22">${safe}</text>`
    : "";
  const svg =
    kind === "backdrop"
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="g" cx="70%" cy="35%" r="75%"><stop offset="0%" stop-color="#1A1713"/><stop offset="100%" stop-color="#040507"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="720" cy="180" r="220" fill="#D8BE94" fill-opacity="0.06"/>${backdropText}</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#171922"/><stop offset="100%" stop-color="#040507"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="240" cy="110" r="95" fill="#D8BE94" fill-opacity="0.07"/>${posterText}</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function getFilmImageUrl(
  m: FlagshipFilm | undefined,
  kind: "poster" | "backdrop" = "poster",
  isOnline = true,
  showFallbackText = true
): string {
  if (!m) return fallbackPlateSvg("CINÉASTE", "", kind, showFallbackText);
  if (!isOnline) return fallbackPlateSvg(m.title, m.year, kind, showFallbackText);
  const p =
    kind === "backdrop" ? m.backdrop_path || m.poster_path : m.poster_path;
  if (!p) return fallbackPlateSvg(m.title, m.year, kind, showFallbackText);
  if (p.startsWith("http") || p.startsWith("data:")) return p;
  return `${kind === "backdrop" ? IMG_W1280 : IMG_W500}${p.startsWith("/") ? p : `/${p}`}`;
}

export function toLibraryMovie(m: FlagshipFilm): Movie {
  return {
    id: m.id,
    tmdb_id: m.id,
    media_type: m.media_type,
    title: m.title,
    overview: m.overview,
    poster_path: m.poster_path || undefined,
    backdrop_path: m.backdrop_path || undefined,
    release_date: m.media_type === "movie" ? `${m.year}-01-01` : undefined,
    first_air_date: m.media_type === "tv" ? `${m.year}-01-01` : undefined,
    runtime: m.runtime,
    original_language: m.lang.slice(0, 2).toLowerCase(),
    director: m.director,
    status: "want",
  };
}

export function formatFilmMeta(m: FlagshipFilm): string {
  const genres = (m.genres || []).join(", ").toUpperCase();
  const rating =
    typeof m.imdb_rating === "number" && m.imdb_rating > 0
      ? ` · IMDB ${m.imdb_rating.toFixed(1)}/10`
      : "";
  return `${m.year}${genres ? ` · ${genres}` : ""}${rating}`;
}

/**
 * Merges optional SSR bundle paths and localStorage offline cache into the
 * curated 24-title base catalog so first paint works online AND offline.
 */
export function buildInitialCatalog(
  ssrBundle?: LandingCatalogBundle
): FlagshipFilm[] {
  const byId = new Map<number, { poster?: string; backdrop?: string; overview?: string }>();
  if (ssrBundle) {
    const allSsr = [
      ssrBundle.heroBackdrop,
      ...(ssrBundle.heroPosters || []),
      ...(ssrBundle.masonryFilms || []),
      ...(ssrBundle.trending || []),
      ...(ssrBundle.criticallyAcclaimed || []),
      ...(ssrBundle.indianCinema || []),
    ].filter(Boolean);
    for (const item of allSsr) {
      if (item?.id) {
        byId.set(item.id, {
          poster: item.posterPath || undefined,
          backdrop: item.backdropPath || undefined,
          overview: item.overview || undefined,
        });
      }
    }
  }

  return BASE_CATALOG.map((m) => {
    const ssr = byId.get(m.id);
    if (!ssr) return { ...m };
    return {
      ...m,
      poster_path: m.poster_path || ssr.poster || null,
      backdrop_path: m.backdrop_path || ssr.backdrop || null,
      overview: m.overview || ssr.overview || "",
    };
  });
}

export function loadLandingCache(): Record<string, Partial<FlagshipFilm>> {
  if (typeof window === "undefined") return {};
  try {
    localStorage.removeItem(LEGACY_LANDING_CACHE_KEY);
    const raw = localStorage.getItem(LANDING_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLandingCache(items: FlagshipFilm[]) {
  if (typeof window === "undefined") return;
  try {
    const map: Record<string, Partial<FlagshipFilm>> = {};
    for (const m of items) {
      map[getFilmKey(m)] = {
        poster_path: m.poster_path,
        backdrop_path: m.backdrop_path,
        overview: m.overview,
        imdb_rating: m.imdb_rating,
      };
    }
    localStorage.setItem(LANDING_CACHE_KEY, JSON.stringify(map));
  } catch {}
}

export async function proxyTmdb(payload: Record<string, unknown>): Promise<any | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return null;
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchVerifiedImdbBatch(
  films: FlagshipFilm[]
): Promise<Record<string, { imdb_rating: number | null; letterboxd_rating: number | null }>> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return {};
  try {
    const res = await fetch("/api/ratings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: films.slice(0, 32).map((m) => ({
          key: getFilmKey(m),
          tmdb_id: m.id,
          media_type: m.media_type,
          title: m.title,
          release_date: `${m.year}-01-01`,
        })),
      }),
    });
    if (!res.ok) return {};
    const json = await res.json();
    return json?.ratings || {};
  } catch {
    return {};
  }
}
