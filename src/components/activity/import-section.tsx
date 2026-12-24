"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Film,
  Download,
  Check,
  X,
  ArrowRight,
  Database,
  Layers,
  FolderHeart,
  HelpCircle,
  Clock,
  Eye,
  Bookmark,
} from "lucide-react";
import { tmdbFetch } from "@/lib/tmdb-service";
import { createBatchId } from "@/lib/import-batches";
import type { BatchImportMetadata } from "@/lib/library-provider";
import { RemoveImportedMovies } from "@/components/activity/remove-imported-movies";
import type { Movie, TimelineActivity, Collection } from "@/types";

export type LetterboxdFileType = "watched" | "watchlist" | "ratings" | "list" | "unknown";

export interface ParsedCsvEntry {
  title: string;
  year?: number | null;
  rating?: number | null;
  watchedAt?: string | null;
  description?: string;
  listName?: string;
}

export interface ParsedFile {
  name: string;
  type: LetterboxdFileType;
  entries: ParsedCsvEntry[];
}

export interface ImportSummary {
  addedWatched: number;
  addedWant: number;
  updated: number;
  skipped: number;
  collectionsCreated: number;
  collectionMoviesAdded: number;
  unmatched: number;
  totalParsed: number;
}

interface ImportSectionProps {
  existingMovies: Movie[];
  onBatchImport: (
    movies: Movie[],
    activities?: TimelineActivity[],
    batchMeta?: BatchImportMetadata
  ) => { added: number; updated: number; skipped: number };
  onCreateCollection?: (
    title: string,
    color?: string,
    description?: string,
    initialMovies?: Movie[]
  ) => Collection;
  section?: "all" | "import" | "history";
}

const FILE_TYPE_LABELS: Record<LetterboxdFileType, string> = {
  watched: "Watched History",
  watchlist: "Watchlist Entries",
  ratings: "Personal Ratings",
  list: "Custom Curated List",
  unknown: "Unknown Format",
};

// Global memoized cache for TMDB matching across batches
const tmdbMatchCache = new Map<string, Movie | null>();

export function ImportSection({
  existingMovies,
  onBatchImport,
  onCreateCollection,
  section = "all",
}: ImportSectionProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [parsedFiles, setParsedFiles] = React.useState<ParsedFile[]>([]);
  const [importState, setImportState] = React.useState<"idle" | "matching" | "saving" | "done">("idle");
  const [matchProgress, setMatchProgress] = React.useState(0);
  const [summary, setSummary] = React.useState<ImportSummary | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const totalEntriesCount = React.useMemo(
    () => parsedFiles.reduce((acc, f) => acc + f.entries.length, 0),
    [parsedFiles]
  );

  // Robust CSV parser supporting quotes and commas (Original Cineaste TNe algorithm)
  const parseCsvToObjects = (csvText: string): Record<string, string>[] => {
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];

    const parseLine = (line: string): string[] => {
      const fields: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === "," && !inQuotes) {
          fields.push(current.trim().replace(/^["']|["']$/g, ""));
          current = "";
        } else {
          current += char;
        }
      }
      fields.push(current.trim().replace(/^["']|["']$/g, ""));
      return fields;
    };

    const headers = parseLine(lines[0]);
    const records: Record<string, string>[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseLine(lines[i]);
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] || "";
      });
      records.push(obj);
    }
    return records;
  };

  // Classify CSV by header contents (Original Cineaste RNe algorithm)
  const classifyHeaders = (headers: string[]): LetterboxdFileType => {
    const has = (key: string) => headers.some((h) => h.toLowerCase().includes(key));
    if (has("rating")) return "ratings";
    if (has("date")) return "watched";
    if (has("description")) return "list";
    if (has("position")) return "watchlist";
    return "unknown";
  };

  // Parse a Letterboxd CSV file into structured entries (Original Cineaste MNe algorithm)
  const parseLetterboxdCsv = (csvText: string, filename: string): ParsedFile | null => {
    const records = parseCsvToObjects(csvText);
    if (!records.length) return null;

    const headers = Object.keys(records[0]);
    let type = classifyHeaders(headers);

    // Filename fallback classification
    if (type === "unknown") {
      const lower = filename.toLowerCase();
      if (lower.includes("watched")) type = "watched";
      else if (lower.includes("ratings")) type = "ratings";
      else if (lower.includes("watchlist")) type = "watchlist";
      else type = "list";
    }

    const entries: ParsedCsvEntry[] = records
      .filter((r) => r.Name || r.Title)
      .map((r) => ({
        title: (r.Name || r.Title || "").trim(),
        year: r.Year ? parseInt(r.Year, 10) : null,
        rating: r.Rating ? parseFloat(r.Rating) : null,
        watchedAt: r.Date || null,
        description: (r.Description || "").trim(),
        listName: type === "list" ? filename.replace(/\.csv$/i, "") : undefined,
      }));

    if (!entries.length) return null;

    return {
      name: filename.replace(/\.csv$/i, ""),
      type,
      entries,
    };
  };

  // Handle uploaded files
  const handleFiles = async (files: FileList | File[]) => {
    setErrorMessage(null);
    const fileList = Array.from(files);
    const parsedList: ParsedFile[] = [];

    for (const file of fileList) {
      if (file.name.toLowerCase().endsWith(".csv")) {
        try {
          const text = await file.text();
          const parsed = parseLetterboxdCsv(text, file.name);
          if (parsed && parsed.entries.length) {
            parsedList.push(parsed);
          } else {
            setErrorMessage(`Could not read "${file.name}" as a valid Letterboxd CSV.`);
          }
        } catch (err: any) {
          setErrorMessage(`Error parsing ${file.name}: ${err.message}`);
        }
      }
    }

    if (parsedList.length > 0) {
      setParsedFiles((prev) => [...prev, ...parsedList]);
      setSummary(null);
      setImportState("idle");
    }
  };

  const handleClear = () => {
    setParsedFiles([]);
    setImportState("idle");
    setMatchProgress(0);
    setSummary(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Match single title + year against TMDB (Original Cineaste DNe algorithm)
  const matchMovieWithTmdb = async (title: string, year?: number | null): Promise<Movie | null> => {
    const key = `${title.toLowerCase()}|${year || ""}`;
    if (tmdbMatchCache.has(key)) return tmdbMatchCache.get(key) || null;

    let match: Movie | null = null;
    try {
      const res = await tmdbFetch({ action: "search", query: title, page: 1 });
      const results: Movie[] = res.results || [];
      if (results.length > 0) {
        if (year) {
          match =
            results.find(
              (m) => m.release_date && m.release_date.slice(0, 4) === String(year)
            ) || results[0];
        } else {
          match = results[0];
        }
      }
    } catch {
      match = null;
    }

    tmdbMatchCache.set(key, match);
    return match;
  };

  // Batch process entries in concurrent chunks of 6 (Original Cineaste INe algorithm)
  const batchResolveTmdb = async (
    entries: ParsedCsvEntry[],
    onProgress: (current: number, total: number) => void
  ): Promise<{ entry: ParsedCsvEntry; movie: Movie | null }[]> => {
    const resolved: { entry: ParsedCsvEntry; movie: Movie | null }[] = [];
    const total = entries.length;

    for (let i = 0; i < total; i += 6) {
      const chunk = entries.slice(i, i + 6);
      const batchMatches = await Promise.all(
        chunk.map((item) => matchMovieWithTmdb(item.title, item.year))
      );

      batchMatches.forEach((m, idx) => {
        resolved.push({ entry: chunk[idx], movie: m });
        onProgress(resolved.length, total);
      });
    }

    return resolved;
  };

  // Run full import pipeline (Original Cineaste $Ne execution pipeline)
  const handleExecuteImport = async () => {
    if (!totalEntriesCount) return;

    setImportState("matching");
    setMatchProgress(0);
    setErrorMessage(null);

    // 1. Separate standard library entries (watched/ratings/watchlist) from custom list collections
    const standardMap = new Map<string, ParsedCsvEntry & { targetStatus: "want" | "watched" }>();
    const listFiles: ParsedFile[] = [];

    parsedFiles.forEach((file) => {
      if (file.type === "list") {
        listFiles.push(file);
        return;
      }

      file.entries.forEach((entry) => {
        const key = `${entry.title.toLowerCase()}|${entry.year || ""}`;
        if (!standardMap.has(key)) {
          standardMap.set(key, {
            ...entry,
            targetStatus: "want",
          });
        }
        const record = standardMap.get(key)!;
        if (file.type === "watched") {
          record.targetStatus = "watched";
          if (entry.watchedAt) record.watchedAt = entry.watchedAt;
        }
        if (file.type === "ratings") {
          if (entry.rating) record.rating = entry.rating;
          record.targetStatus = "watched";
        }
      });
    });

    const standardEntries = Array.from(standardMap.values());
    const listEntries: (ParsedCsvEntry & { listName: string })[] = listFiles.flatMap((f) =>
      f.entries.map((e) => ({ ...e, listName: f.name }))
    );

    const allToResolve: ParsedCsvEntry[] = [...standardEntries, ...listEntries];

    // 2. Query TMDB concurrently
    const resolvedResults = await batchResolveTmdb(allToResolve, (curr, tot) => {
      setMatchProgress(Math.round((curr / tot) * 100));
    });

    setImportState("saving");

    // 3. Compare with user's existing vault
    const existingMap = new Map<number, Movie>();
    existingMovies.forEach((m) => existingMap.set(m.tmdb_id || m.id, m));

    const moviesToCommit: Movie[] = [];
    const activitiesToCommit: TimelineActivity[] = [];

    let addedWatched = 0;
    let addedWant = 0;
    let updated = 0;
    let skipped = 0;
    let unmatched = 0;

    const standardResolved = resolvedResults.slice(0, standardEntries.length);
    const listResolved = resolvedResults.slice(standardEntries.length);

    const batchId = createBatchId();
    const sourceFilenames = parsedFiles
      .map((f) => (f.name.endsWith(".csv") ? f.name : `${f.name}.csv`))
      .join(", ");
    const batchCreatedAt = new Date().toISOString();

    standardResolved.forEach(({ entry, movie }) => {
      if (!movie) {
        unmatched++;
        return;
      }

      const movieId = movie.tmdb_id || movie.id;
      const existing = existingMap.get(movieId);
      const targetStatus = (entry as any).targetStatus || (entry.watchedAt ? "watched" : "want");

      if (existing) {
        let isChanged = false;
        const updates: Partial<Movie> = {};

        if (targetStatus === "watched" && existing.status !== "watched") {
          updates.status = "watched";
          updates.watched_date = entry.watchedAt || new Date().toISOString().split("T")[0];
          isChanged = true;
        }
        if (entry.rating && existing.rating !== entry.rating) {
          updates.rating = entry.rating;
          isChanged = true;
        }

        if (isChanged) {
          moviesToCommit.push({ ...existing, ...updates });
          updated++;
        } else {
          skipped++;
        }
      } else {
        const newMovie: Movie = {
          ...movie,
          status: targetStatus,
          rating: entry.rating ?? undefined,
          watched_date:
            targetStatus === "watched"
              ? entry.watchedAt || new Date().toISOString().split("T")[0]
              : undefined,
          created_date: batchCreatedAt,
        };

        moviesToCommit.push(newMovie);
        const provenanceMeta = {
          import_batch_id: batchId,
          import_source_filename: sourceFilenames || undefined,
        };
        if (targetStatus === "watched") {
          addedWatched++;
          activitiesToCommit.push({
            id: `act-imp-w-${movieId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: "watched",
            tmdb_id: movieId,
            title: newMovie.title,
            poster_path: newMovie.poster_path,
            rating: newMovie.rating,
            metadata: provenanceMeta,
            occurred_at: newMovie.watched_date ? `${newMovie.watched_date}T12:00:00Z` : batchCreatedAt,
          });
        } else {
          addedWant++;
          activitiesToCommit.push({
            id: `act-imp-a-${movieId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: "added",
            tmdb_id: movieId,
            title: newMovie.title,
            poster_path: newMovie.poster_path,
            metadata: provenanceMeta,
            occurred_at: batchCreatedAt,
          });
        }
      }
    });

    // 4. Create Curated Collections for list CSVs
    let collectionsCreated = 0;
    let collectionMoviesAdded = 0;
    const createdCollectionIds: string[] = [];
    const createdCollectionTitles: string[] = [];

    for (const listFile of listFiles) {
      const itemsForThisList = listResolved
        .filter((r) => (r.entry as any).listName === listFile.name)
        .map((r) => r.movie)
        .filter((m): m is Movie => Boolean(m));

      if (itemsForThisList.length > 0 && onCreateCollection) {
        const created = onCreateCollection(
          listFile.name,
          "#F2F4F7",
          `Imported from Letterboxd list: ${listFile.name}`,
          itemsForThisList
        );
        if (created?.id) {
          createdCollectionIds.push(created.id);
          createdCollectionTitles.push(created.title);
        }
        collectionsCreated++;
        collectionMoviesAdded += itemsForThisList.length;
      }
    }

    // 5. Commit batch to library store with full batch provenance
    if (moviesToCommit.length > 0 || createdCollectionIds.length > 0) {
      onBatchImport(moviesToCommit, activitiesToCommit, {
        id: batchId,
        filename: sourceFilenames || null,
        collectionIds: createdCollectionIds,
        collectionTitles: createdCollectionTitles,
        totalParsed: totalEntriesCount,
        unmatchedCount: unmatched,
      });
    }

    setSummary({
      addedWatched,
      addedWant,
      updated,
      skipped,
      collectionsCreated,
      collectionMoviesAdded,
      unmatched,
      totalParsed: totalEntriesCount,
    });

    setImportState("done");
  };

  // Download Sample CSV Helper
  const handleDownloadSample = () => {
    const sample = `Name,Year,Rating,Date\nInception,2010,4.5,2024-05-12\nInterstellar,2014,5,2024-06-18\nBlade Runner 2049,2017,4,2024-07-22\nDune: Part Two,2024,5,2024-08-10\nParasite,2019,4.5,2024-09-05`;
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "letterboxd_sample_watched.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (section === "history") {
    return (
      <div className="space-y-5">
        <RemoveImportedMovies />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Temporary batch cleanup & permanent import history */}
      {section === "all" && <RemoveImportedMovies />}

      {/* Completed Summary View */}
      {importState === "done" && summary ? (
        <div className="space-y-5">
          <div className="p-5 sm:p-6 rounded-[20px] bg-[#12141C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="w-11 h-11 rounded-full bg-[#F4F0E8] text-[#040507] grid place-items-center shrink-0">
                <Check className="w-5 h-5 stroke-[2.5]" />
              </span>
              <div>
                <h3 className="font-heading text-lg font-bold text-[#F4F0E8]">
                  Import Complete
                </h3>
                <p className="font-sans text-xs text-[#8E8B82]">
                  Your Letterboxd library has been added to My Library.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-2 rounded-full bg-[#1B1E29] text-[#F4F0E8] font-sans text-xs font-medium hover:bg-[#252A3A] transition cursor-pointer"
              >
                Import More
              </button>
              <Link
                href="/watchlist"
                className="px-5 py-2 rounded-full bg-[#F4F0E8] text-[#040507] font-sans font-semibold text-xs hover:bg-white transition inline-flex items-center gap-1.5"
              >
                <span>Go to Watchlist</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">Watched Added</p>
                <p className="text-xl font-heading font-bold text-[#F4F0E8] tabular-nums">
                  {summary.addedWatched}
                </p>
              </div>
              <Eye className="w-4 h-4 text-[#D8BE94]" />
            </div>

            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">Watchlist Added</p>
                <p className="text-xl font-heading font-bold text-[#F4F0E8] tabular-nums">
                  {summary.addedWant}
                </p>
              </div>
              <Bookmark className="w-4 h-4 text-[#D8BE94]" />
            </div>

            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">Updated</p>
                <p className="text-xl font-heading font-bold text-[#F4F0E8] tabular-nums">
                  {summary.updated}
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-[#D8BE94]" />
            </div>

            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">Collections</p>
                <p className="text-xl font-heading font-bold text-[#F4F0E8] tabular-nums">
                  {summary.collectionsCreated}
                </p>
              </div>
              <FolderHeart className="w-4 h-4 text-[#D8BE94]" />
            </div>

            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">In Collections</p>
                <p className="text-xl font-heading font-bold text-[#F4F0E8] tabular-nums">
                  {summary.collectionMoviesAdded}
                </p>
              </div>
              <Layers className="w-4 h-4 text-[#8E8B82]" />
            </div>

            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">Already Saved</p>
                <p className="text-xl font-heading font-bold text-[#8E8B82] tabular-nums">
                  {summary.skipped}
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-[#8E8B82]" />
            </div>

            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">Unmatched</p>
                <p className="text-xl font-heading font-bold text-[#F4F0E8] tabular-nums">
                  {summary.unmatched}
                </p>
              </div>
              <AlertCircle className="w-4 h-4 text-[#8E8B82]" />
            </div>

            <div className="p-4 rounded-[16px] bg-[#12141C] flex items-center justify-between">
              <div>
                <p className="font-sans text-[11px] text-[#8E8B82]">Total Parsed</p>
                <p className="text-xl font-heading font-bold text-[#F4F0E8] tabular-nums">
                  {summary.totalParsed}
                </p>
              </div>
              <FileText className="w-4 h-4 text-[#8E8B82]" />
            </div>
          </div>
        </div>
      ) : (
        /* Active Import Workspace */
        <div className="space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-[14px] bg-rose-500/12 font-sans text-xs text-rose-300 flex items-center justify-between">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="p-1 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Clean Obsidian Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
            }}
            className="rounded-[22px] bg-[#12141C] p-8 sm:p-10 text-center cursor-pointer hover:bg-[#181B26] transition-colors space-y-3.5 select-none"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFiles(e.target.files);
              }}
            />

            <span className="w-12 h-12 rounded-2xl bg-[#1B1E29] grid place-items-center text-[#D8BE94] mx-auto">
              <Upload className="w-5 h-5" />
            </span>

            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="font-heading text-base sm:text-lg font-bold text-[#F4F0E8]">
                Drop Letterboxd CSV files or click to browse
              </h3>
              <p className="font-sans text-xs text-[#8E8B82] leading-relaxed">
                Supports <span className="font-mono text-[#D5D0C6]">watched.csv</span>,{" "}
                <span className="font-mono text-[#D5D0C6]">ratings.csv</span>,{" "}
                <span className="font-mono text-[#D5D0C6]">watchlist.csv</span>, and custom list CSVs.
              </p>
            </div>

            <div className="pt-1">
              <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#F4F0E8] text-[#040507] font-sans font-semibold text-xs">
                Browse CSV Files
              </span>
            </div>
          </div>

          {/* Staged Files List */}
          {parsedFiles.length > 0 && (
            <div className="p-5 rounded-[20px] bg-[#12141C] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm sm:text-base font-bold text-[#F4F0E8] flex items-center gap-2 tabular-nums">
                  <Film className="w-4 h-4 text-[#D8BE94]" />
                  <span>
                    {totalEntriesCount} titles across {parsedFiles.length} file{parsedFiles.length > 1 ? "s" : ""}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={handleClear}
                  className="font-sans text-xs text-[#8E8B82] hover:text-[#F4F0E8] transition cursor-pointer"
                >
                  Clear All
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {parsedFiles.map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 rounded-[14px] bg-[#1B1E29]"
                  >
                    <span className="w-8 h-8 rounded-lg bg-[#0A0B0F] grid place-items-center text-[#D8BE94] shrink-0">
                      <FileText className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-sans text-xs font-semibold text-[#F4F0E8] truncate">{f.name}.csv</p>
                      <p className="font-mono text-[10px] text-[#8E8B82] tabular-nums">
                        {FILE_TYPE_LABELS[f.type]} · {f.entries.length} titles
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {importState === "matching" || importState === "saving" ? (
                <div className="p-4 rounded-[14px] bg-[#0A0B0F] space-y-2.5">
                  <div className="flex items-center justify-between font-sans text-xs font-semibold text-[#F4F0E8]">
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#D8BE94]" />
                      <span>
                        {importState === "matching"
                          ? `Matching titles to TMDB… ${matchProgress}%`
                          : "Saving to My Library…"}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[#D8BE94]">{matchProgress}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1B1E29] overflow-hidden">
                    <div
                      className="h-full bg-[#D8BE94] transition-all duration-200"
                      style={{ width: importState === "saving" ? "100%" : `${matchProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleExecuteImport}
                  className="w-full h-11 rounded-full bg-[#F4F0E8] text-[#040507] font-sans font-semibold text-xs inline-flex items-center justify-center gap-2 hover:bg-white transition select-none cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import {totalEntriesCount} Titles to My Library</span>
                </button>
              )}
            </div>
          )}

          {/* Compact Mapping Guide */}
          <div className="rounded-[20px] bg-[#12141C] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-heading text-xs font-semibold text-[#F4F0E8] flex items-center gap-2">
                <HelpCircle className="w-3.5 h-3.5 text-[#D8BE94]" />
                <span>How Letterboxd Import Works</span>
              </p>
              <button
                type="button"
                onClick={handleDownloadSample}
                className="font-mono text-[10.5px] text-[#D8BE94] hover:text-[#F4F0E8] inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Sample CSV</span>
              </button>
            </div>
            <p className="font-sans text-xs text-[#8E8B82] leading-relaxed">
              Export from Letterboxd via <span className="text-[#D5D0C6]">Settings → Export your data</span>, unzip, and drop the CSV files above:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans text-[11px] text-[#8E8B82]">
              <div className="p-3 rounded-[12px] bg-[#0A0B0F]">
                <span className="font-mono font-medium text-[#F4F0E8]">watched.csv</span> · Marked watched with date
              </div>
              <div className="p-3 rounded-[12px] bg-[#0A0B0F]">
                <span className="font-mono font-medium text-[#F4F0E8]">watchlist.csv</span> · Added to Watchlist
              </div>
              <div className="p-3 rounded-[12px] bg-[#0A0B0F]">
                <span className="font-mono font-medium text-[#F4F0E8]">ratings.csv</span> · Personal scores applied
              </div>
              <div className="p-3 rounded-[12px] bg-[#0A0B0F]">
                <span className="font-mono font-medium text-[#F4F0E8]">list CSVs</span> · Saved as private collections
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
