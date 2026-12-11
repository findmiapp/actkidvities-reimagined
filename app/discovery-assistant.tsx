"use client";

import Link from "next/link";
import { MessageCircle, Mic, Send, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import style from "./discovery-assistant.module.css";

type SpeechEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechCapture = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};
type CaptureWindow = Window & {
  SpeechRecognition?: new () => SpeechCapture;
  webkitSpeechRecognition?: new () => SpeechCapture;
};

interface Idea {
  slug: string;
  title: string;
  kind: string;
  location: string;
  ages: string;
  price: string;
  schedule: string | null;
}

interface Suggestions {
  criteria: string[];
  matches: Idea[];
  alternatives: Idea[];
}

function disposeCapture(recognizer: SpeechCapture) {
  recognizer.onresult = null;
  recognizer.onerror = null;
  recognizer.onend = null;
  recognizer.abort();
}

function IdeaList({ ideas, onChoose }: { ideas: Idea[]; onChoose: () => void }) {
  return <ul className={style.ideas}>{ideas.map((idea) => <li key={idea.slug}>
    <Link href={`/listing/${idea.slug}`} onNavigate={onChoose}>
      <strong>{idea.title}</strong>
      <span>{idea.kind} · {idea.location} · Ages {idea.ages} · {idea.price}</span>
      {idea.schedule && <span>{idea.schedule}</span>}
    </Link>
  </li>)}</ul>;
}

export default function DiscoveryAssistant() {
  const panelId = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const microphoneButton = useRef<HTMLButtonElement>(null);
  const capture = useRef<SpeechCapture | null>(null);
  const request = useRef<AbortController | null>(null);
  const [open, setOpen] = useState(false);
  const [voice, setVoice] = useState(false);
  const [recording, setRecording] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [asked, setAsked] = useState("");
  const [result, setResult] = useState<Suggestions | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const browser = window as CaptureWindow;
    setVoice(Boolean(browser.SpeechRecognition || browser.webkitSpeechRecognition));
    return () => {
      request.current?.abort();
      request.current = null;
      if (capture.current) disposeCapture(capture.current);
      capture.current = null;
    };
  }, []);

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);

  function cancelVoice() {
    if (capture.current) disposeCapture(capture.current);
    capture.current = null;
    setRecording(false);
  }

  function close(restoreFocus = true) {
    cancelVoice();
    if (request.current) {
      request.current.abort();
      request.current = null;
      setBusy(false);
      setAsked("");
    }
    setOpen(false);
    if (restoreFocus) launcher.current?.focus({ preventScroll: true });
  }

  function microphone() {
    if (recording) {
      cancelVoice();
      return;
    }
    const browser = window as CaptureWindow;
    const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognition) return;

    const recognizer = new Recognition();
    capture.current = recognizer;
    recognizer.lang = "en-US";
    recognizer.continuous = false;
    recognizer.interimResults = false;
    recognizer.onresult = (event) => {
      const phrase = event.results[0]?.[0]?.transcript;
      if (phrase) setPrompt(phrase.slice(0, 250));
      if (document.activeElement === microphoneButton.current) {
        input.current?.focus({ preventScroll: true });
      }
    };
    recognizer.onerror = () => {
      setRecording(false);
      setNotice("Voice input is unavailable. You can type your idea below.");
    };
    recognizer.onend = () => {
      if (capture.current === recognizer) capture.current = null;
      setRecording(false);
    };
    try {
      setNotice("");
      recognizer.start();
      setRecording(true);
    } catch {
      cancelVoice();
      setNotice("Voice input is unavailable. You can type your idea below.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || (busy && question === asked)) return;
    cancelVoice();
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice("");
    setResult(null);
    setAsked(question);
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch("/api/discovery-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: question }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Search unavailable");
      const suggestions = await response.json() as Suggestions;
      if (request.current !== controller) return;
      setResult(suggestions);
      setPrompt((draft) => draft.trim() === question ? "" : draft);
    } catch {
      if (request.current === controller) {
        setNotice("Search is unavailable right now. Try again in a moment.");
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  let status = notice;
  if (recording) status = "Listening for your idea…";
  else if (busy) status = "Looking for ideas…";
  else if (!notice && result) status = `${result.matches.length} matching ${result.matches.length === 1 ? "idea" : "ideas"}${result.alternatives.length ? ` and ${result.alternatives.length} with different criteria` : ""}.`;

  return <div className={style.assistant} onKeyDown={(event) => {
    if (!open || event.key !== "Escape" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }}>
    <button ref={launcher} type="button" className={style.launcher} aria-expanded={open} aria-controls={open ? panelId : undefined}
      aria-haspopup="dialog" aria-label={open ? "Close discovery assistant" : "Open discovery assistant"}
      onClick={() => open ? close() : setOpen(true)}>
      {open ? <X size={23} aria-hidden="true" /> : <MessageCircle size={25} aria-hidden="true" />}
    </button>
    {open && <section id={panelId} className={style.panel} role="dialog" aria-label="Discovery assistant">
      <header className={style.header}>
        <div><strong>Find family ideas</strong><span>Discovery assistant</span></div>
        <button type="button" className={style.iconButton} aria-label="Close discovery assistant" onClick={() => close()}><X size={22} aria-hidden="true" /></button>
      </header>
      <p className={style.srOnly} role="status">{status}</p>
      <div className={style.content} aria-busy={busy}>
        {!asked && <p>Tell me the age, neighborhood, budget, or kind of day you have in mind.</p>}
        {asked && <p className={style.question}>{asked}</p>}
        {busy && <p>Looking for ideas…</p>}
        {result && <>
          {result.criteria.length > 0 && <p className={style.criteria}>Search criteria · {result.criteria.join(" · ")}</p>}
          <h3>{result.matches.length ? "Matching ideas" : "No matching ideas"}</h3>
          {result.matches.length > 0 && <IdeaList ideas={result.matches} onChoose={() => close(false)} />}
          {result.alternatives.length > 0 && <><h3>Ideas with different criteria</h3><IdeaList ideas={result.alternatives} onChoose={() => close(false)} /></>}
        </>}
        {notice && <p>{notice}</p>}
        {recording && <p>Listening for your idea…</p>}
      </div>
      <form className={style.form} onSubmit={submit}>
        {voice && <button ref={microphoneButton} type="button" className={style.iconButton} aria-label={recording ? "Stop voice input" : "Use microphone"}
          aria-pressed={recording} onClick={microphone}><Mic size={19} aria-hidden="true" /></button>}
        <input ref={input} value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={250}
          placeholder="Try “Free fun this weekend”" aria-label="Your family activity idea" />
        <button type="submit" className={style.send} disabled={!prompt.trim() || (busy && prompt.trim() === asked)} aria-label="Find ideas"><Send size={18} aria-hidden="true" /></button>
      </form>
    </section>}
  </div>;
}
