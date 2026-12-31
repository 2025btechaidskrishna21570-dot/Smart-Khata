import { useCallback, useEffect, useRef, useState } from "react";

const getSpeech = () =>
  typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null;

export default function useSpeechRecognition(lang, onFinalTranscript) {
  const supported = Boolean(getSpeech());
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState(() =>
    supported ? "" : "This browser does not support voice typing. Please use Chrome or Edge."
  );

  const onFinalRef = useRef(onFinalTranscript);
  const langRef = useRef(lang);
  const recRef = useRef(null);
  const stoppedRef = useRef(true);
  const fatalRef = useRef(false);
  const retriesRef = useRef(0);
  const listeningRef = useRef(false);
  const timerRef = useRef(null);
  const prevLangRef = useRef(lang);

  useEffect(() => { onFinalRef.current = onFinalTranscript; }, [onFinalTranscript]);
  useEffect(() => { langRef.current = lang; }, [lang]);

  const stop = useCallback(() => {
    stoppedRef.current = true;
    clearTimeout(timerRef.current);
    try { recRef.current?.stop(); } catch { /* ignore */ }
    listeningRef.current = false;
    setIsListening(false);
    setInterimText("");
  }, []);

  const start = useCallback(() => {
    const SpeechRec = getSpeech();
    if (!SpeechRec || listeningRef.current) return;
    stoppedRef.current = false;
    fatalRef.current = false;
    retriesRef.current = 0;

    const launch = () => {
      let done = 0;
      const rec = new SpeechRec();
      rec.lang = langRef.current;
      rec.continuous = true;
      rec.interimResults = true;

      rec.onstart = () => {
        listeningRef.current = true;
        fatalRef.current = false;
        setIsListening(true);
        setError("");
      };

      rec.onresult = (e) => {
        let interim = "";
        for (let i = done; i < e.results.length; i++) {
          const res = e.results[i];
          const chunk = res[0]?.transcript?.trim() || "";
          if (res.isFinal) {
            if (chunk) { retriesRef.current = 0; onFinalRef.current?.(chunk); }
            done = i + 1;
          } else if (chunk) {
            interim += (interim ? " " : "") + chunk;
          }
        }
        setInterimText(interim);
      };

      rec.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          fatalRef.current = true; stoppedRef.current = true;
          setError("Microphone permission is blocked. Please allow microphone access from the address bar.");
        } else if (e.error === "audio-capture") {
          fatalRef.current = true; stoppedRef.current = true;
          setError("No microphone found. Please check your microphone connection.");
        } else if (e.error === "network") {
          fatalRef.current = true; stoppedRef.current = true;
          setError("Voice recognition stopped due to a network issue.");
        }
      };

      rec.onend = () => {
        setInterimText("");
        listeningRef.current = false;
        if (!stoppedRef.current && !fatalRef.current && retriesRef.current < 5) {
          retriesRef.current += 1;
          try { launch(); return; } catch { /* stop below */ }
        }
        setIsListening(false);
      };

      recRef.current = rec;
      rec.start();
    };

    try { launch(); } catch { setError("Could not start the microphone. Please click again."); }
  }, []);

  const toggle = useCallback(() => (listeningRef.current ? stop() : start()), [start, stop]);

  useEffect(() => {
    if (prevLangRef.current !== lang) {
      prevLangRef.current = lang;
      if (listeningRef.current) {
        stop();
        timerRef.current = setTimeout(start, 250);
      }
    }
  }, [lang, start, stop]);

  useEffect(() => () => {
    stoppedRef.current = true;
    clearTimeout(timerRef.current);
    if (recRef.current) {
      recRef.current.onend = null;
      try { recRef.current.stop(); } catch { /* ignore */ }
    }
  }, []);

  return { supported, isListening, interimText, error, setError, toggle, stop };
}
