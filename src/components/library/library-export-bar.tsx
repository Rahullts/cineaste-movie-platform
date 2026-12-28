"use client";

import * as React from "react";
import { Download, FileText } from "lucide-react";
import { getMediaType } from "@/lib/media-identity";
import type { Collection, Movie, TimelineActivity } from "@/types";

interface LibraryExportBarProps {
  movies: Movie[];
  collections: Collection[];
  activities: TimelineActivity[];
}

export function LibraryExportBar({ movies, collections, activities }: LibraryExportBarProps) {
  const dateTag = new Date().toISOString().slice(0, 10);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: "Cineaste",
      titles: movies,
      collections,
      activities,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cineaste-library-${dateTag}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string | number | undefined | null) => {
      const s = String(val ?? "");
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = "media_type,tmdb_id,title,status,rating,is_favorite,release_date,watched_date";
    const rows = movies.map((m) =>
      [
        getMediaType(m),
        m.tmdb_id || m.id,
        escapeCsv(m.title),
        m.status || "want",
        m.rating ?? "",
        m.is_favorite ? "true" : "false",
        m.release_date || "",
        m.watched_date || m.watched_at || "",
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cineaste-library-${dateTag}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-[20px] bg-[#12141C] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D8BE94]">
          Backup &amp; Portability
        </p>
        <h2 className="font-heading text-lg font-bold text-[#F4F0E8]">Export My Library</h2>
        <p className="font-sans text-xs text-[#8E8B82] tabular-nums">
          Download your Movies &amp; TV Series library ({movies.length} titles, {collections.length} collections) as JSON or CSV.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleExportJson}
          disabled={movies.length === 0 && collections.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F0E8] px-4 py-2 font-sans text-xs font-semibold text-[#040507] hover:bg-white disabled:opacity-40 transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export JSON</span>
        </button>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={movies.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#1B1E29] px-4 py-2 font-sans text-xs font-medium text-[#F4F0E8] hover:bg-[#252A3A] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>
    </div>
  );
}
