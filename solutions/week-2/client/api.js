import { useState } from "react";

export async function api(path, method = "GET", body) {
  const res = await fetch("/api" + path, {
    method,
    headers: { "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error([data.error ?? "Request failed", data.fields?.join(", ")].filter(Boolean).join(" "));
  return data;
}

// Runs one action at a time and exposes its loading and error state.
export function useAction() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function run(label, action) {
    setBusy(label);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }
  return { busy, error, run };
}
