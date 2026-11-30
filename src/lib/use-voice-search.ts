"use client";

import * as React from "react";

export interface UseVoiceSearchOptions {
  /** Called continuously as interim or final words are recognized */
  onTranscript?: (transcript: string, isFinal: boolean) => void;
  /** Called once when speech is finalized (or stopped with captured speech) */
  onFinalTranscript: (transcript: string) => void;
  lang?: string;
}

export interface UseVoiceSearchResult {
  isListening: boolean;
  voiceError: string | null;
  voiceStatusText: string | null;
  toggleVoice: (e?: React.MouseEvent) => void;
  stopVoice: () => void;
  clearVoiceFeedback: () => void;
}

/**
 * Shared synchronous Web Speech recognition hook for TopNav & Discover.
 * Calls `recognition.start()` synchronously inside the user gesture and
 * streams interim transcripts live so spoken queries are never lost.
 */
export function useVoiceSearch({
  onTranscript,
  onFinalTranscript,
  lang = "en-US",
}: UseVoiceSearchOptions): UseVoiceSearchResult {
  const [isListening, setIsListening] = React.useState(false);
  const [voiceError, setVoiceError] = React.useState<string | null>(null);
  const [voiceStatusText, setVoiceStatusText] = React.useState<string | null>(null);

  const recognitionRef = React.useRef<any>(null);
  const latestTranscriptRef = React.useRef<string>("");
  const submittedRef = React.useRef<boolean>(false);
  const onTranscriptRef = React.useRef(onTranscript);
  const onFinalRef = React.useRef(onFinalTranscript);

  React.useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onFinalRef.current = onFinalTranscript;
  }, [onTranscript, onFinalTranscript]);

  React.useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore teardown abort errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const clearVoiceFeedback = React.useCallback(() => {
    setVoiceError(null);
    setVoiceStatusText(null);
  }, []);

  const stopVoice = React.useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setIsListening(false);
  }, []);

  const toggleVoice = React.useCallback(
    (e?: React.MouseEvent) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (typeof window === "undefined") return;

      setVoiceError(null);

      // Stop active session cleanly (and submit any interim transcript via onend)
      if (isListening) {
        stopVoice();
        return;
      }

      if (!window.isSecureContext) {
        setVoiceStatusText(null);
        setVoiceError("Voice search requires a secure HTTPS connection.");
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

      try {
        try {
          recognitionRef.current?.abort();
        } catch {
          // Ignore prior cleanup errors
        }

        const recognition = new SpeechRecognitionCtor();
        recognitionRef.current = recognition;
        latestTranscriptRef.current = "";
        submittedRef.current = false;

        recognition.lang = lang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
          setVoiceError(null);
          setVoiceStatusText("Listening... speak a film title or mood");
        };

        recognition.onresult = (event: any) => {
          let combined = "";
          let hasFinal = false;

          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res?.[0]?.transcript || "";
            combined += piece;
            if (res.isFinal) {
              hasFinal = true;
            }
          }

          const clean = combined.trim();
          if (!clean) return;

          latestTranscriptRef.current = clean;
          onTranscriptRef.current?.(clean, hasFinal);

          if (hasFinal && !submittedRef.current) {
            submittedRef.current = true;
            setVoiceError(null);
            setVoiceStatusText(`Recognized: "${clean}"`);
            onFinalRef.current(clean);
            window.setTimeout(() => {
              setVoiceStatusText(null);
            }, 1400);
          }
        };

        recognition.onnomatch = () => {
          setVoiceStatusText(null);
          setVoiceError("Could not recognize speech. Please speak clearly and try again.");
        };

        recognition.onerror = (event: any) => {
          setIsListening(false);
          setVoiceStatusText(null);
          const code = event?.error;

          if (code === "aborted") {
            setVoiceStatusText(null);
            return;
          }
          if (code === "not-allowed" || code === "service-not-allowed") {
            setVoiceError(
              "Microphone permission blocked. Allow mic access in your browser address bar and try again."
            );
          } else if (code === "audio-capture") {
            setVoiceError("No active microphone detected on this device.");
          } else if (code === "no-speech") {
            setVoiceError("No speech heard — tap the voice wave icon and speak near your mic.");
          } else if (code === "network") {
            setVoiceError(
              "Voice recognition service unavailable here — try Chrome/Edge or type your query directly."
            );
          } else {
            setVoiceError("Could not capture speech clearly. Tap the voice wave and speak right away.");
          }
        };

        recognition.onend = () => {
          setIsListening(false);
          const pending = latestTranscriptRef.current.trim();
          if (pending && !submittedRef.current) {
            submittedRef.current = true;
            setVoiceError(null);
            setVoiceStatusText(`Searching: "${pending}"`);
            onFinalRef.current(pending);
            window.setTimeout(() => {
              setVoiceStatusText(null);
            }, 1400);
          } else {
            setVoiceStatusText((prev) =>
              prev && prev.startsWith("Listening") ? null : prev
            );
          }
        };

        setIsListening(true);
        setVoiceStatusText("Listening... speak a film title or mood");
        // Must execute synchronously within the click handler to preserve user activation
        recognition.start();
      } catch {
        setIsListening(false);
        setVoiceStatusText(null);
        setVoiceError(
          "Could not start voice search. Check microphone permissions in your browser."
        );
      }
    },
    [isListening, lang, stopVoice]
  );

  return {
    isListening,
    voiceError,
    voiceStatusText,
    toggleVoice,
    stopVoice,
    clearVoiceFeedback,
  };
}
