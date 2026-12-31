import { useState, type ReactNode } from "react";

/** Transfers are explicit. No remote destinations, automatic saves or shared clipboard. */
export function savePacket(name: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.download = name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Packet({
  label,
  value,
  name,
}: {
  label: string;
  value: unknown;
  name: string;
}) {
  const text = JSON.stringify(value, null, 2);
  return (
    <div className="is-out">
      <button onClick={() => savePacket("rain-" + name + ".json", text)}>{label}</button>
      <details>
        <summary>Inspect {name} JSON</summary>
        <textarea
          aria-label={name + " JSON"}
          readOnly
          rows={7}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
        />
      </details>
    </div>
  );
}

export function Load({
  title,
  action,
  apply,
  limit = 65536,
  formats = ".json,application/json",
}: {
  title: string;
  action: string;
  apply: (text: string) => void;
  limit?: number;
  formats?: string;
}) {
  const [text, set] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function load(file: File) {
    wait(true);
    set("");
    fail("");
    try {
      if (file.size > limit) throw new Error();
      set(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
    } catch {
      fail("Use a UTF-8 file up to " + limit / 1024 + " KiB.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="is-stack">
      <label>
        {title}
        <input
          type="file"
          disabled={busy}
          accept={formats}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void load(f);
          }}
        />
      </label>
      <label>
        Or paste {title.toLowerCase()}
        <textarea
          autoComplete="off"
          spellCheck={false}
          rows={3}
          maxLength={limit}
          disabled={busy}
          value={text}
          onChange={(e) => {
            set(e.target.value);
            fail("");
          }}
        />
      </label>
      <button
        disabled={busy || !text.trim()}
        onClick={() => {
          try {
            apply(text);
            set("");
            fail("");
          } catch {
            fail(
              "Cannot accept this file. Check its format, size, study, role, and any required digest.",
            );
          }
        }}
      >
        {action}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function Confirm({
  digest,
  children,
  label,
  onConfirm,
}: {
  digest: string;
  children: ReactNode;
  label: string;
  onConfirm: (typed: string, reviewed: boolean) => void;
}) {
  const [typed, change] = useState(""),
    [reviewed, check] = useState(false),
    [error, fail] = useState(false);
  return (
    <div className="is-consent is-stack">
      <code>{digest}</code>
      <label className="is-check">
        <input
          type="checkbox"
          checked={reviewed}
          onChange={(e) => check(e.target.checked)}
        />
        <span>{children}</span>
      </label>
      <label>
        First 8 characters of this digest
        <input
          value={typed}
          maxLength={8}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <button
        className="is-run"
        disabled={!reviewed || typed !== digest.slice(0, 8)}
        onClick={() => {
          if (!reviewed || typed !== digest.slice(0, 8)) return;
          change("");
          check(false);
          try {
            onConfirm(typed, reviewed);
            fail(false);
          } catch {
            fail(true);
          }
        }}
      >
        {label}
      </button>
      {error && (
        <p role="alert">
          Approval refused or verification failed. Check that both records match the plan
          and engine.
        </p>
      )}
    </div>
  );
}
