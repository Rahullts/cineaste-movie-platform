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
    <div className="rounded-2xl bg-[#11141C] shadow-[0_18px_44px_-22px_rgba(0,0,0,0.85)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-400">
          Backup &amp; Portability
        </p>
        <h2 className="font-heading text-lg font-bold text-white">Export Your Archive</h2>
        <p className="text-xs text-[#8A93A2]">
          Download your real Movies &amp; TV Series library ({movies.length} titles, {collections.length} collections) as JSON or CSV.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleExportJson}
          disabled={movies.length === 0 && collections.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#090B10] hover:bg-neutral-200 disabled:opacity-40 transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Backup (.json)</span>
        </button>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={movies.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#161A25] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2432] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Spreadsheet (.csv)</span>
        </button>
      </div>
    </div>
  );
}
