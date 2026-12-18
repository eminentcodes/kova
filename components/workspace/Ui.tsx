"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { messageOf } from "@/lib/client";
import { FieldIcon as Icon } from "@/components/site/FieldIcon";

export { FieldIcon as Icon } from "@/components/site/FieldIcon";
export { messageOf };

export function Heading({ title, intro, tag }: { title: string; intro: string; tag?: string }) {
  return (
    <header className="wk-heading">
      <div>
        <h1>{title}</h1>
        <p>{intro}</p>
      </div>
      {tag && <span className="wk-tag">{tag}</span>}
    </header>
  );
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className={`wk-note${error ? " wk-error" : ""}`} role={error ? "alert" : "status"}>
      {children}
    </div>
  );
}

export function useJob() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return { busy, error, run, setError };
}

export function ModeTag({ children = "Naira ready" }: { children?: ReactNode }) {
  return (
    <span className="wk-mode">
      <i />
      {children}
    </span>
  );
}

export function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="wk-rows">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ShareLink({
  url,
  title,
  text,
  label = "Share",
  variant = "primary",
}: {
  url: string;
  title: string;
  text: string;
  label?: string;
  variant?: "primary" | "quiet";
}) {
  const [result, setResult] = useState("");

  async function share() {
    setResult("");
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (reason) {
        if (reason instanceof Error && reason.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      setResult("manual");
    }
  }

  return (
    <>
      <button className={`wk-btn ${variant}`} type="button" onClick={() => void share()}>
        <Icon name="northeast" />
        {label}
      </button>
      {result === "copied" && <span role="status" className="wk-help">Link copied</span>}
      {result === "manual" && (
        <label className="wk-field">
          Copy this link
          <input value={url} readOnly onFocus={(event) => event.target.select()} />
        </label>
      )}
    </>
  );
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  variant = "quiet",
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  variant?: "primary" | "quiet";
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button className={`wk-btn ${variant}`} type="button" onClick={() => void copy()}>
      <Icon name="copy" />
      {copied ? copiedLabel : label}
    </button>
  );
}
