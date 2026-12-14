import React, { useState } from "react";
import { api } from "../services/api.js";

export default function PlanPreview({ goals, run }) {
  const [goalId, setGoalId] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function selectGoal(id) {
    setGoalId(id);
    setPreview(null);
    setError("");
    setSaved(false);
  }

  async function generate() {
    setBusy("preview");
    setError("");
    setSaved(false);
    try {
      setPreview(await api("/plans/preview", "POST", { goalId }));
    } catch (err) {
      setPreview(null);
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function confirm() {
    setBusy("confirm");
    const { goalVersion, generatedPlan } = preview;
    // run() reloads the saved plans and shows any error at the top of the page.
    if (await run("/plans/confirm", "POST", { goalId, goalVersion, generatedPlan })) {
      setPreview(null);
      setSaved(true);
    }
    setBusy("");
  }

  return (
    <section className="panel">
      <h2>AI study plan</h2>
      <label>
        Goal for the AI plan
        <select value={goalId} disabled={!!busy} onChange={(e) => selectGoal(e.target.value)}>
          <option value="">Select a goal</option>
          {goals.map((g) => (
            <option key={g._id} value={g._id}>{g.subject}</option>
          ))}
        </select>
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      {saved && <p role="status">Plan saved.</p>}
      {preview && (
        <label>
          Draft: {preview.days} days, {preview.availableHours} hours. Not saved yet, edit it if needed.
          <textarea
            rows={14}
            disabled={!!busy}
            value={preview.generatedPlan}
            onChange={(e) => setPreview({ ...preview, generatedPlan: e.target.value })}
          />
        </label>
      )}
      <div className="actions">
        <button type="button" className="secondary" disabled={!goalId || !!busy} onClick={generate}>
          {busy === "preview" ? "Generating…" : preview ? "Regenerate" : "Preview AI plan"}
        </button>
        {preview && (
          <button type="button" disabled={!!busy || !preview.generatedPlan.trim()} onClick={confirm}>
            {busy === "confirm" ? "Saving…" : "Save this plan"}
          </button>
        )}
      </div>
    </section>
  );
}
