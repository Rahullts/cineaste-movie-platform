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
  realm: RealmId;
  tint: [number, number, number];
  palette: [string, string];
  dna: [number, number, number, number, number, number];
  overview: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  imdb_rating?: number | null;
  letterboxd_rating?: number | null;
}

export type FinishId = "crimson" | "chrome" | "noir";
export type RealmId = "blockbusters" | "indian" | "scifi" | "auteurs" | "series";
export type GalleryMode = "carousel" | "corridor" | "matrix";

export const LANDING_CACHE_KEY = "cineaste:landing:catalog_cache:v4";
const LEGACY_LANDING_CACHE_KEYS = [
  "cineaste:landing:catalog_cache:v1",
  "cineaste:landing:catalog_cache:v2",
  "cineaste:landing:catalog_cache:v3",
];
export const PASS_PREFS_KEY = "cineaste:landing:pass_prefs:v3";
export const BRAIN_PREFS_KEY = "cineaste:landing:brain_prefs:v1";

export const IMG_W500 = "https://image.tmdb.org/t/p/w500";
export const IMG_W1280 = "https://image.tmdb.org/t/p/w1280";

export const getFilmKey = (m: Pick<FlagshipFilm, "media_type" | "id">): string =>
  `${m.media_type}:${m.id}`;

export const HERO_KEYS = [
  "movie:693134",
  "movie:157336",
  "movie:335984",
  "movie:410331",
  "movie:496243",
  "movie:743563",
  "movie:872585",
];

export const GALLERY_KEYS = [
  "movie:693134",
  "movie:157336",
  "movie:335984",
  "movie:410331",
  "movie:496243",
  "movie:743563",
  "movie:872585",
  "movie:575351",
  "movie:843",
  "tv:95396",
  "tv:126308",
  "tv:70523",
];

export const BRAIN_KEYS = [
  "movie:693134",
  "movie:335984",
  "movie:157336",
  "movie:410331",
  "tv:95396",
];

// Exactly 6 Featured Titles: 4 IMAX Sci-Fi & Mass Movies + 2 Best TV Series
export const SWATCH_KEYS = [
  "movie:693134",
  "movie:335984",
  "movie:157336",
  "movie:743563",
  "tv:95396",
  "tv:1396",
];

export interface MembershipPlan {
  id: "free" | "pro" | "premium";
  badge: string;
  passTitle: string;
  name: string;
  price: string;
  period: string;
  desc: string;
  perks: string[];
}

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: "free",
    badge: "FREE",
    passTitle: "CINÉASTE STANDARD",
    name: "Free",
    price: "₹0",
    period: "/ forever",
    desc: "Everything you need to start your personal cinema watchlist.",
    perks: [
      "Unlimited Watchlist & Favorites",
      "Up to 3 Custom Collections",
      "Smart Watch Reminders & Diary",
    ],
  },
  {
    id: "pro",
    badge: "MOST POPULAR",
    passTitle: "CINÉASTE PRO",
    name: "Pro",
    price: "₹299",
    period: "/ month",
    desc: "For dedicated cinephiles tracking global and regional cinema.",
    perks: [
      "Unlimited Collections & Smart Lists",
      "AI Mood & Voice Discovery",
      "Streaming Release Alerts & Full Stats",
    ],
  },
  {
    id: "premium",
    badge: "ALL-ACCESS",
    passTitle: "CINÉASTE PREMIUM",
    name: "Premium",
    price: "₹599",
    period: "/ month",
    desc: "The complete private vault experience with collector tools.",
    perks: [
      "Everything in Pro Included",
      "Shared Family Vaults (up to 3 seats)",
      "4K Custom Posters, Priority Exports & Early Access",
    ],
  },
];

export interface RitualStep {
  num: string;
  label: string;
  title: string;
  desc: string;
  filmKey: string;
  cta: string;
  action: "search" | "queue" | "brain" | "dossier" | "vault";
}

export const RITUAL_STEPS: RitualStep[] = [
  {
    num: "01",
    label: "Discover",
    title: "Find any film without noise.",
    desc: "Search global blockbusters, regional Indian masterpieces, and world auteurs with live cast and official trailers.",
    filmKey: "movie:157336",
    cta: "Try Search",
    action: "search",
  },
  {
    num: "02",
    label: "Queue",
    title: "Save it to your watchlist.",
    desc: "Capture a movie the second someone recommends it. Your second brain holds runtime, language, and context cleanly.",
    filmKey: "movie:693134",
    cta: "Save Film",
    action: "queue",
  },
  {
    num: "03",
    label: "Notify",
    title: "Get nudged at the right moment.",
    desc: "Set streaming release alerts or weekend watch reminders so great movies never sit forgotten in a list.",
    filmKey: "movie:410331",
    cta: "Configure Alerts",
    action: "brain",
  },
  {
    num: "04",
    label: "Rate & Log",
    title: "Record how it moved you.",
    desc: "Flip films from queued to watched, log your score, and preserve a quick note right after the credits roll.",
    filmKey: "movie:496243",
    cta: "Inspect Dossier",
    action: "dossier",
  },
  {
    num: "05",
    label: "Remember",
    title: "Keep your archive forever.",
    desc: "Revisit every film, note, and favorite year after year — your complete cinema memory, always yours.",
    filmKey: "movie:335984",
    cta: "Open Watchlist",
    action: "vault",
  },
];

export const REALM_TABS: { id: RealmId; label: string }[] = [
  { id: "blockbusters", label: "Blockbusters" },
  { id: "indian", label: "Indian Cinema" },
  { id: "scifi", label: "Sci-Fi & Noir" },
  { id: "auteurs", label: "World Auteurs" },
  { id: "series", label: "TV Series" },
];

export const GALLERY_MODE_TABS: { id: GalleryMode; label: string }[] = [
  { id: "carousel", label: "3D Carousel" },
  { id: "corridor", label: "Depth Corridor" },
  { id: "matrix", label: "Levitation Matrix" },
];

export const FINISHES = {
  crimson: {
    label: "Obsidian Crimson",
    bg: "linear-gradient(108deg, rgba(6, 7, 10, 0.90) 0%, rgba(28, 12, 16, 0.56) 48%, rgba(28, 12, 16, 0.14) 100%)",
    accent: "#E5484D",
    c1: "#180B0E",
    c2: "#2B1116",
  },
  chrome: {
    label: "Liquid Silver",
    bg: "linear-gradient(108deg, rgba(9, 11, 16, 0.88) 0%, rgba(20, 24, 34, 0.54) 48%, rgba(24, 30, 44, 0.12) 100%)",
    accent: "#F5F5F7",
    c1: "#161A24",
    c2: "#262C3B",
  },
  noir: {
    label: "Pure Noir",
    bg: "linear-gradient(108deg, rgba(5, 6, 8, 0.92) 0%, rgba(12, 14, 19, 0.58) 48%, rgba(12, 14, 19, 0.14) 100%)",
    accent: "#C8CDD8",
    c1: "#0A0B0F",
    c2: "#151822",
  },
} as const;

/**
 * 30-title verified TMDB roster (60/60 HTTP 200 poster & backdrop assets).
 * Zero hardcoded TMDB vote_average scores — verified IMDb ratings hydrate live
 * via /api/ratings when online, and offline mode uses inline SVG plates.
 */
export const BASE_CATALOG: FlagshipFilm[] = [
  // Hero & Blockbusters
  {
    id: 693134,
    media_type: "movie",
    title: "Dune: Part Two",
    year: "2024",
    runtime: 166,
    lang: "English",
    director: "Denis Villeneuve",
    genres: ["Sci-Fi", "Drama"],
    realm: "blockbusters",
    tint: [56, 189, 248],
    palette: ["#121622", "#262E42"],
    dna: [95, 45, 20, 65, 60, 88],
    poster_path: "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg",
    backdrop_path: "/24Ov8wnusgnzXwjV1eDm0Lzo5da.jpg",
    overview:
      "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
  },
  {
    id: 157336,
    media_type: "movie",
    title: "Interstellar",
    year: "2014",
    runtime: 169,
    lang: "English",
    director: "Christopher Nolan",
    genres: ["Sci-Fi", "Adventure"],
    realm: "blockbusters",
    tint: [78, 162, 232],
    palette: ["#0D1420", "#1E2F4A"],
    dna: [98, 30, 15, 58, 55, 92],
    poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdrop_path: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    overview:
      "Explorers make use of a newly discovered wormhole to surpass the limitations on human space travel.",
  },
  {
    id: 335984,
    media_type: "movie",
    title: "Blade Runner 2049",
    year: "2017",
    runtime: 164,
    lang: "English",
    director: "Denis Villeneuve",
    genres: ["Sci-Fi", "Neo-Noir"],
    realm: "scifi",
    tint: [52, 211, 153],
    palette: ["#101822", "#223244"],
    dna: [92, 86, 18, 84, 78, 76],
    poster_path: "/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg",
    backdrop_path: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
    overview:
      "Officer K unearths a long-buried secret that leads him on a solitary quest to find former blade runner Rick Deckard.",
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
    realm: "indian",
    tint: [56, 189, 248],
    palette: ["#0D131F", "#1F2F48"],
    dna: [20, 96, 98, 82, 84, 92],
    poster_path: "/tl3WcNY41um1OOsjr3z6eqK31yN.jpg",
    backdrop_path: "/m6VG14fAMqrvsXBoRlMVS38AFhr.jpg",
    overview:
      "A gifted carrom player from North Madras is drawn into a three-decade dockland turf war among rival crime lords.",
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
    realm: "auteurs",
    tint: [52, 211, 153],
    palette: ["#0C1814", "#1A382E"],
    dna: [28, 72, 35, 98, 94, 88],
    poster_path: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
    backdrop_path: "/hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg",
    overview:
      "The unemployed Kim family infiltrates the household of the affluent Parks, triggering an escalating clash of architecture and class.",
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
    realm: "indian",
    tint: [139, 92, 246],
    palette: ["#151220", "#2B2340"],
    dna: [34, 88, 96, 52, 95, 62],
    poster_path: "/774UV1aCURb4s4JfEFg3IEMu5Zj.jpg",
    backdrop_path: "/dkIX4dSMuVqjfrPGunBJUR7K3LQ.jpg",
    overview:
      "A black-ops investigator uncovers a covert war against a ruthless narcotics syndicate behind a string of masked murders.",
  },
  {
    id: 872585,
    media_type: "movie",
    title: "Oppenheimer",
    year: "2023",
    runtime: 180,
    lang: "English",
    director: "Christopher Nolan",
    genres: ["Drama", "History"],
    realm: "blockbusters",
    tint: [148, 163, 184],
    palette: ["#12151C", "#262C3B"],
    dna: [42, 48, 22, 86, 74, 96],
    poster_path: "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
    backdrop_path: "/neeNHeXjMF5fXoCJRsOmkNGC7q.jpg",
    overview:
      "The story of American scientist J. Robert Oppenheimer and his role in the development of the atomic bomb.",
  },
  {
    id: 155,
    media_type: "movie",
    title: "The Dark Knight",
    year: "2008",
    runtime: 152,
    lang: "English",
    director: "Christopher Nolan",
    genres: ["Action", "Crime"],
    realm: "blockbusters",
    tint: [96, 165, 250],
    palette: ["#0A0F1A", "#182640"],
    dna: [45, 92, 20, 70, 94, 82],
    poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    backdrop_path: "/cfT29Im5VDvjE0RpyKOSdCKZal7.jpg",
    overview:
      "Batman raises the stakes in his war on crime as the Joker plunges Gotham into moral chaos.",
  },
  {
    id: 27205,
    media_type: "movie",
    title: "Inception",
    year: "2010",
    runtime: 148,
    lang: "English",
    director: "Christopher Nolan",
    genres: ["Sci-Fi", "Thriller"],
    realm: "blockbusters",
    tint: [56, 189, 248],
    palette: ["#0B121D", "#1B2D45"],
    dna: [94, 72, 18, 70, 92, 74],
    poster_path: "/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
    backdrop_path: "/s3TBrRGB1iav7gFOCNx3H31MoES.jpg",
    overview:
      "A thief who steals corporate secrets through dream-sharing technology is given the inverse task of planting an idea.",
  },
  {
    id: 569094,
    media_type: "movie",
    title: "Across the Spider-Verse",
    year: "2023",
    runtime: 140,
    lang: "English",
    director: "Joaquim Dos Santos",
    genres: ["Animation", "Action"],
    realm: "blockbusters",
    tint: [168, 85, 247],
    palette: ["#130F21", "#2B2147"],
    dna: [82, 42, 28, 76, 84, 78],
    poster_path: "/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
    backdrop_path: "/kVd3a9YeLGkoeR50jGEXM6EqseS.jpg",
    overview:
      "Miles Morales catapults across the Multiverse, encountering a team of Spider-People charged with protecting its existence.",
  },

  // Indian Craft
  {
    id: 432011,
    media_type: "movie",
    title: "Super Deluxe",
    year: "2019",
    runtime: 176,
    lang: "Tamil",
    director: "Thiagarajan Kumararaja",
    genres: ["Drama", "Thriller"],
    realm: "indian",
    tint: [167, 139, 250],
    palette: ["#13101F", "#272040"],
    dna: [45, 84, 96, 90, 86, 88],
    poster_path: "/rTsYDdFWyw87CTk4YgJO6nYmVcJ.jpg",
    backdrop_path: "/n1KIiBJf3M8zvKj2WEMKapUlrRe.jpg",
    overview:
      "Four intersecting Chennai tales of fate, morality, and cosmic absurdity collide over one surreal day.",
  },
  {
    id: 575351,
    media_type: "movie",
    title: "Kumbalangi Nights",
    year: "2019",
    runtime: 135,
    lang: "Malayalam",
    director: "Madhu C. Narayanan",
    genres: ["Drama", "Romance"],
    realm: "indian",
    tint: [45, 212, 191],
    palette: ["#09171A", "#15343C"],
    dna: [15, 35, 98, 92, 44, 96],
    poster_path: "/lJ3RvIirE2C7gdBKvPRaoQ3iCo2.jpg",
    backdrop_path: "/sbvMZYlGrPSkZ08TIrV6pqwO0ST.jpg",
    overview:
      "Four fractured brothers in a Kochi fishing village slowly learn the meaning of warmth, love, and home.",
  },
  {
    id: 1166133,
    media_type: "movie",
    title: "Bramayugam",
    year: "2024",
    runtime: 139,
    lang: "Malayalam",
    director: "Rahul Sadasivan",
    genres: ["Horror", "Mystery"],
    realm: "indian",
    tint: [148, 163, 184],
    palette: ["#0E1016", "#222733"],
    dna: [36, 78, 96, 88, 92, 78],
    poster_path: "/snQLwRrfQAl5YFKVefZq9Lbscki.jpg",
    backdrop_path: "/40UyKmlHffRjBDBk7XuI1GwDIwJ.jpg",
    overview:
      "A folk singer fleeing captivity seeks shelter inside a decaying ancestral mansion steeped in monochrome myth.",
  },
  {
    id: 538858,
    media_type: "movie",
    title: "Tumbbad",
    year: "2018",
    runtime: 104,
    lang: "Hindi",
    director: "Rahi Anil Barve",
    genres: ["Horror", "Mystery"],
    realm: "indian",
    tint: [142, 134, 158],
    palette: ["#131218", "#272533"],
    dna: [42, 70, 94, 86, 90, 74],
    poster_path: "/z1xOCxw780WFJC5uCTMfCkQ4Agi.jpg",
    backdrop_path: "/l0YKBu3LaehIFzBNjseLjx7MbaN.jpg",
    overview:
      "Generational greed unfolds inside a rain-soaked, cursed ancestral estate in twentieth-century Maharashtra.",
  },

  // Sci-Fi & Noir
  {
    id: 329865,
    media_type: "movie",
    title: "Arrival",
    year: "2016",
    runtime: 116,
    lang: "English",
    director: "Denis Villeneuve",
    genres: ["Sci-Fi", "Drama"],
    realm: "scifi",
    tint: [125, 211, 252],
    palette: ["#0F151D", "#212E40"],
    dna: [95, 38, 15, 88, 66, 92],
    poster_path: "/x2FJsf1ElAgr63Y3PNPtJrcmpoe.jpg",
    backdrop_path: "/8MUZz7oPXQftFTslZpRP3CVMOoq.jpg",
    overview:
      "A linguist is recruited to communicate with mysterious alien visitors whose written language alters perception of time.",
  },
  {
    id: 146233,
    media_type: "movie",
    title: "Prisoners",
    year: "2013",
    runtime: 153,
    lang: "English",
    director: "Denis Villeneuve",
    genres: ["Crime", "Thriller"],
    realm: "scifi",
    tint: [148, 163, 184],
    palette: ["#101319", "#232936"],
    dna: [22, 95, 18, 84, 96, 88],
    poster_path: "/uhviyknTT5cEQXbn6vWIqfM4vGm.jpg",
    backdrop_path: "/3RFmTz5h2UuFWEV4oH00XICBR9y.jpg",
    overview:
      "When two young girls vanish on Thanksgiving, a desperate father takes matters into his own hands.",
  },
  {
    id: 77,
    media_type: "movie",
    title: "Memento",
    year: "2000",
    runtime: 113,
    lang: "English",
    director: "Christopher Nolan",
    genres: ["Mystery", "Thriller"],
    realm: "scifi",
    tint: [56, 189, 248],
    palette: ["#0D151D", "#1D2F40"],
    dna: [62, 92, 15, 86, 94, 78],
    poster_path: "/nzlv62aC0octS5AklAiWpXLX9Z0.jpg",
    backdrop_path: "/7Wev9JMo6R5XAfz2KDvXb7oPMmy.jpg",
    overview:
      "Leonard Shelby tracks down the man who murdered his wife while battling severe short-term memory loss.",
  },
  {
    id: 1949,
    media_type: "movie",
    title: "Zodiac",
    year: "2007",
    runtime: 157,
    lang: "English",
    director: "David Fincher",
    genres: ["Crime", "Mystery"],
    realm: "scifi",
    tint: [148, 163, 184],
    palette: ["#10141A", "#222A36"],
    dna: [24, 98, 16, 88, 90, 84],
    poster_path: "/6YmeO4pB7XTh8P8F960O1uA14JO.jpg",
    backdrop_path: "/3zCPI4JFc54xvLaJ71oI2KoP3az.jpg",
    overview:
      "A cartoonist, a journalist, and two detectives become consumed by the hunt for San Francisco’s Zodiac killer.",
  },
  {
    id: 11423,
    media_type: "movie",
    title: "Memories of Murder",
    year: "2003",
    runtime: 131,
    lang: "Korean",
    director: "Bong Joon-ho",
    genres: ["Crime", "Mystery"],
    realm: "scifi",
    tint: [52, 211, 153],
    palette: ["#0F1514", "#202E2C"],
    dna: [18, 96, 28, 98, 90, 86],
    poster_path: "/jcgUjx1QcupGzjntTVlnQ15lHqy.jpg",
    backdrop_path: "/6Kn6qW3an3DkPl3MahWemTzrjCt.jpg",
    overview:
      "In 1986 rural Korea, detectives struggle against rain, fog, and uncertainty to catch the nation’s first serial killer.",
  },

  // World Auteurs
  {
    id: 843,
    media_type: "movie",
    title: "In the Mood for Love",
    year: "2000",
    runtime: 98,
    lang: "Cantonese",
    director: "Wong Kar-wai",
    genres: ["Romance", "Drama"],
    realm: "auteurs",
    tint: [244, 114, 182],
    palette: ["#180F14", "#331E29"],
    dna: [18, 30, 26, 99, 40, 96],
    poster_path: "/8BgGbbWiLNhPtkMkN0gGTnbtvBv.jpg",
    backdrop_path: "/ffQFnAUm2Uu4RU0nijpjPRf9TBT.jpg",
    overview:
      "Two neighbors in 1962 Hong Kong form an achingly restrained bond after suspecting their spouses of infidelity.",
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
    realm: "auteurs",
    tint: [251, 113, 133],
    palette: ["#171015", "#30202B"],
    dna: [34, 88, 28, 96, 96, 80],
    poster_path: "/pWDtjs568ZfOTMbURQBYuT4Qxka.jpg",
    backdrop_path: "/rwf5SUTiEsmfkXAgy15R0UtJUtv.jpg",
    overview:
      "Released after fifteen unexplained years in captivity, a man has five days to uncover his captor’s motive.",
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
    realm: "auteurs",
    tint: [125, 211, 252],
    palette: ["#0D121D", "#1E2840"],
    dna: [16, 20, 24, 92, 35, 96],
    poster_path: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
    backdrop_path: "/7HR38hMBl23lf38MAN63y4pKsHz.jpg",
    overview:
      "Two deeply connected childhood sweethearts reunite in New York twenty years after emigration pulled them apart.",
  },
  {
    id: 244786,
    media_type: "movie",
    title: "Whiplash",
    year: "2014",
    runtime: 107,
    lang: "English",
    director: "Damien Chazelle",
    genres: ["Drama", "Music"],
    realm: "auteurs",
    tint: [148, 163, 184],
    palette: ["#11141B", "#232938"],
    dna: [22, 40, 20, 88, 86, 98],
    poster_path: "/7fn624j5lj3xTme2SgiLCeuedmO.jpg",
    backdrop_path: "/fRGxZuo7jJUWQsVg9PREb98Aclp.jpg",
    overview:
      "An ambitious young jazz drummer enrolls at a cutthroat music conservatory under an abusive instructor.",
  },
  {
    id: 238,
    media_type: "movie",
    title: "The Godfather",
    year: "1972",
    runtime: 175,
    lang: "English",
    director: "Francis Ford Coppola",
    genres: ["Crime", "Drama"],
    realm: "auteurs",
    tint: [148, 163, 184],
    palette: ["#111318", "#242834"],
    dna: [18, 98, 22, 95, 76, 98],
    poster_path: "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg",
    backdrop_path: "/tSPT36ZKlP2WVHJLM4cQPLSzv3b.jpg",
    overview:
      "Spanning the years 1945 to 1955, a chronicle of the fictional Italian-American Corleone crime family.",
  },

  // Prestige Series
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
    realm: "series",
    tint: [52, 211, 153],
    palette: ["#091916", "#143830"],
    dna: [94, 72, 18, 88, 92, 84],
    poster_path: "/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg",
    backdrop_path: "/ixgFmf1X59PUZam2qbAfskx2gQr.jpg",
    overview:
      "Mark leads a team of Lumon office workers whose memories have been surgically divided between work and personal lives.",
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
    genres: ["Drama", "History"],
    realm: "series",
    tint: [148, 134, 158],
    palette: ["#141016", "#2C2230"],
    dna: [24, 58, 30, 94, 78, 96],
    poster_path: "/7O4iVfOMQmdCSxhOg1WnzG1AgYT.jpg",
    backdrop_path: "/bwSmgmd90hCWwqOKQYTEraeOZhJ.jpg",
    overview:
      "In feudal Japan of 1600, Lord Yoshii Toranaga fights for survival as his enemies on the Council of Regents unite.",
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
    realm: "series",
    tint: [56, 189, 248],
    palette: ["#0B111A", "#1A273B"],
    dna: [96, 82, 22, 94, 92, 84],
    poster_path: "/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg",
    backdrop_path: "/3jDXL4Xvj3AzDOF6UH1xeyHW8MH.jpg",
    overview:
      "A missing child sets four families in Winden on a frantic hunt for answers across three generations.",
  },
  {
    id: 200861,
    media_type: "tv",
    title: "Suzhal: The Vortex",
    year: "2022",
    runtime: 48,
    seasons: 2,
    lang: "Tamil",
    director: "Pushkar & Gayatri",
    genres: ["Crime", "Mystery"],
    realm: "series",
    tint: [167, 139, 250],
    palette: ["#14101A", "#2B2238"],
    dna: [28, 90, 96, 78, 92, 78],
    poster_path: "/z6IJi7xmAMmKdbzSnwguIXLIVjN.jpg",
    backdrop_path: "/hEFbJLsoFhEcf3OtFgptrllxBxI.jpg",
    overview:
      "In a small industrial town in Tamil Nadu, a missing-person investigation unravels the town during a ten-day festival.",
  },
  {
    id: 136315,
    media_type: "tv",
    title: "The Bear",
    year: "2022",
    runtime: 34,
    seasons: 3,
    lang: "English",
    director: "Christopher Storer",
    genres: ["Drama", "Comedy"],
    realm: "series",
    tint: [56, 189, 248],
    palette: ["#0A121D", "#162740"],
    dna: [18, 36, 20, 84, 72, 96],
    poster_path: "/eKfVzzEazSIjJMrw9ADa2x8ksLz.jpg",
    backdrop_path: "/aJtG4txtmiRHwAAqENQHZvBs6kY.jpg",
    overview:
      "A young fine-dining chef returns to Chicago to run his family’s chaotic sandwich shop.",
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
    realm: "series",
    tint: [52, 211, 153],
    palette: ["#0C1712", "#1A3428"],
    dna: [28, 98, 20, 92, 94, 96],
    poster_path: "/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg",
    backdrop_path: "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
    overview:
      "A chemistry teacher diagnosed with terminal cancer turns to manufacturing methamphetamine to secure his family’s future.",
  },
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
    ? `<text x="56" y="476" fill="#E5484D" font-family="monospace" font-size="16" letter-spacing="3">${year || "ARCHIVE"}</text><text x="56" y="444" fill="#F5F5F7" font-family="sans-serif" font-weight="700" font-size="38">${safe}</text>`
    : "";
  const posterText = showText
    ? `<text x="24" y="42" fill="#E5484D" font-family="monospace" font-size="14" letter-spacing="2">${year || "ARCHIVE"}</text><text x="24" y="434" fill="#F5F5F7" font-family="sans-serif" font-weight="700" font-size="22">${safe}</text>`
    : "";
  const svg =
    kind === "backdrop"
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="g" cx="72%" cy="32%" r="78%"><stop offset="0%" stop-color="#1D1216"/><stop offset="55%" stop-color="#090B10"/><stop offset="100%" stop-color="#050608"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="720" cy="170" r="240" fill="#E5484D" fill-opacity="0.09"/><circle cx="240" cy="390" r="200" fill="#C8CDD8" fill-opacity="0.04"/>${backdropText}</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#19161F"/><stop offset="100%" stop-color="#050608"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="240" cy="108" r="96" fill="#E5484D" fill-opacity="0.11"/><circle cx="80" cy="360" r="110" fill="#C8CDD8" fill-opacity="0.05"/>${posterText}</svg>`;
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
    for (const key of LEGACY_LANDING_CACHE_KEYS) {
      localStorage.removeItem(key);
    }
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
