"use client";

import * as React from "react";

export interface UseVoiceSearchOptions {
  /** Called continuously as interim or final words are recognized */
  onTranscript?: (transcript: string, isFinal: boolean) => void;
  /** Called once when speech is finalized (or stopped with captured speech) */
  onFinalTranscript: (transcript: string) => void;
  /** Optional BCP-47 speech recognition locale (defaults to browser locale or en-IN/en-US) */
  lang?: string;
}

export interface UseVoiceSearchResult {
  isListening: boolean;
  voiceError: string | null;
  voiceStatusText: string | null;
  voiceLang: string;
  setVoiceLang: (lang: string) => void;
  toggleVoice: (e?: React.MouseEvent) => void;
  stopVoice: () => void;
  clearVoiceFeedback: () => void;
}

export const VOICE_LANGUAGE_OPTIONS: { code: string; label: string }[] = [
  { code: "en-US", label: "EN" },
  { code: "en-IN", label: "EN-IN" },
  { code: "ta-IN", label: "TA" },
  { code: "hi-IN", label: "HI" },
  { code: "ml-IN", label: "ML" },
  { code: "te-IN", label: "TE" },
  { code: "kn-IN", label: "KN" },
];

function resolveDefaultVoiceLang(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language;
  }
  return "en-US";
}

/**
 * Shared synchronous Web Speech recognition hook for Header Search Veil,
 * Quick Add Deck, and Discover.
 *
 * Fixes:
 * - Joins multi-chunk results with spaces so spoken titles never mash together
 * - Ignores stale events from previously aborted recognition instances
 * - Calls recognition.start() synchronously inside user gesture activation
 * - Provides clear recovery messages for mic permission / network / no-speech errors
 * - Exposes optional locale switching for global + Indian cinema titles
 */
export function useVoiceSearch({
  onTranscript,
  onFinalTranscript,
  lang,
}: UseVoiceSearchOptions): UseVoiceSearchResult {
  const [isListening, setIsListening] = React.useState(false);
  const [voiceError, setVoiceError] = React.useState<string | null>(null);
  const [voiceStatusText, setVoiceStatusText] = React.useState<string | null>(null);
  const [voiceLang, setVoiceLang] = React.useState<string>(() => lang || "en-US");

  const recognitionRef = React.useRef<any>(null);
  const latestTranscriptRef = React.useRef<string>("");
  const submittedRef = React.useRef<boolean>(false);
  const statusTimerRef = React.useRef<number | null>(null);
  const onTranscriptRef = React.useRef(onTranscript);
  const onFinalRef = React.useRef(onFinalTranscript);

  React.useEffect(() => {
    if (!lang && typeof navigator !== "undefined" && navigator.language) {
      setVoiceLang(navigator.language.startsWith("en-IN") ? "en-IN" : navigator.language);
    }
  }, [lang]);

  React.useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onFinalRef.current = onFinalTranscript;
  }, [onTranscript, onFinalTranscript]);

  const clearStatusTimer = React.useCallback(() => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      clearStatusTimer();
      const active = recognitionRef.current;
      recognitionRef.current = null;
      try {
        active?.abort();
      } catch {
        // Ignore teardown abort errors
      }
    };
  }, [clearStatusTimer]);

  const clearVoiceFeedback = React.useCallback(() => {
    clearStatusTimer();
    setVoiceError(null);
    setVoiceStatusText(null);
  }, [clearStatusTimer]);

  const stopVoice = React.useCallback(() => {
    const active = recognitionRef.current;
    if (!active) {
      setIsListening(false);
      return;
    }
    try {
      active.stop();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
    }
  }, []);

  const toggleVoice = React.useCallback(
    (e?: React.MouseEvent) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (typeof window === "undefined") return;

      clearStatusTimer();
      setVoiceError(null);

      // Second tap stops cleanly and lets onend finalize any pending transcript
      if (isListening && recognitionRef.current) {
        stopVoice();
        return;
      }

      if (!window.isSecureContext) {
        setVoiceStatusText(null);
        setVoiceError("Voice search requires HTTPS (secure browser context).");
        return;
      }

      const SpeechRecognitionCtor =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

      if (!SpeechRecognitionCtor) {
        setVoiceStatusText(null);
        setVoiceError(
          "Voice recognition is not supported in this browser. Try Chrome, Edge, or Safari."
        );
        return;
      }

      // Abort any prior instance and detach reference so its late events are ignored
      const prev = recognitionRef.current;
      recognitionRef.current = null;
      if (prev) {
        try {
          prev.abort();
        } catch {}
      }

      try {
        const recognition = new SpeechRecognitionCtor();
        recognitionRef.current = recognition;
        latestTranscriptRef.current = "";
        submittedRef.current = false;

        recognition.lang = resolveDefaultVoiceLang(voiceLang);
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;

        recognition.onstart = () => {
          if (recognitionRef.current !== recognition) return;
          setIsListening(true);
          setVoiceError(null);
          setVoiceStatusText(`Listening (${recognition.lang})... speak a title or mood`);
        };

        recognition.onresult = (event: any) => {
          if (recognitionRef.current !== recognition) return;
          const parts: string[] = [];
          let hasFinal = false;

          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = String(res?.[0]?.transcript || "").trim();
            if (piece) parts.push(piece);
            if (res?.isFinal) hasFinal = true;
          }

          const clean = parts.join(" ").replace(/\s+/g, " ").trim();
          if (!clean) return;

          latestTranscriptRef.current = clean;
          onTranscriptRef.current?.(clean, hasFinal);
          setVoiceStatusText(hasFinal ? `Heard: "${clean}"` : `Hearing: "${clean}"`);

          if (hasFinal && !submittedRef.current) {
            submittedRef.current = true;
            setVoiceError(null);
            onFinalRef.current(clean);
            clearStatusTimer();
            statusTimerRef.current = window.setTimeout(() => {
              setVoiceStatusText(null);
            }, 1600);
          }
        };

        recognition.onnomatch = () => {
          if (recognitionRef.current !== recognition) return;
          setVoiceStatusText(null);
          setVoiceError("Could not match speech — try again slightly closer to your mic.");
        };

        recognition.onerror = (event: any) => {
          if (recognitionRef.current !== recognition) return;
          recognitionRef.current = null;
          setIsListening(false);
          setVoiceStatusText(null);
          const code = event?.error;

          if (code === "aborted") {
            return;
          }
          if (code === "not-allowed" || code === "service-not-allowed") {
            setVoiceError(
              "Microphone access denied. Click the lock/mic icon in your browser address bar to allow it."
            );
          } else if (code === "audio-capture") {
            setVoiceError("No active microphone detected. Check your Windows/macOS input device.");
          } else if (code === "no-speech") {
            setVoiceError("No speech detected — tap the mic wave and speak right away.");
          } else if (code === "network") {
            setVoiceError(
              "Browser speech service unreachable (common in Brave or offline). Use Chrome/Edge or type directly."
            );
          } else {
            setVoiceError("Voice capture interrupted. Tap the mic wave to try again.");
          }
        };

        recognition.onend = () => {
          if (recognitionRef.current !== recognition) return;
          recognitionRef.current = null;
          setIsListening(false);
          const pending = latestTranscriptRef.current.trim();
          if (pending && !submittedRef.current) {
            submittedRef.current = true;
            setVoiceError(null);
            setVoiceStatusText(`Searching: "${pending}"`);
            onFinalRef.current(pending);
            clearStatusTimer();
            statusTimerRef.current = window.setTimeout(() => {
              setVoiceStatusText(null);
            }, 1600);
          } else {
            setVoiceStatusText((prevText) =>
              prevText && prevText.startsWith("Listening") ? null : prevText
            );
          }
        };

        setIsListening(true);
        setVoiceStatusText("Starting microphone...");
        // Execute synchronously inside click handler to preserve user activation
        recognition.start();
      } catch (err: any) {
        recognitionRef.current = null;
        setIsListening(false);
        setVoiceStatusText(null);
        setVoiceError(
          err?.name === "NotAllowedError"
            ? "Microphone permission blocked. Allow mic access in your browser settings."
            : "Could not start voice search. Check your microphone and try again."
        );
      }
    },
    [isListening, voiceLang, stopVoice, clearStatusTimer]
  );

  return {
    isListening,
    voiceError,
    voiceStatusText,
    voiceLang,
    setVoiceLang,
    toggleVoice,
    stopVoice,
    clearVoiceFeedback,
  };
}
