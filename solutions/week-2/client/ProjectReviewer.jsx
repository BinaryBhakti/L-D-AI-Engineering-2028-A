import React, { useEffect, useState } from "react";
import { api, useAction } from "./api.js";

const sampleCriteria = `Functionality: The main user flow described in the assignment is implemented
Validation: Invalid input is rejected before it is used
Error handling: Failures produce a controlled message
Code organization: Responsibilities are separated and names are clear`;

const parseCriteria = (lines) => lines.split("\n").filter((line) => line.trim()).map((line) => {
  const [name, ...description] = line.split(":");
  return { name, description: description.join(":") };
});

export default function ProjectReviewer() {
  const { busy, error, run } = useAction();
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [reviews, setReviews] = useState([]);
  const selected = submissions.find((s) => s._id === selectedId);

  const openSubmission = (id) => run("Loading…", async () => {
    setSelectedId(id);
    setReviews([]);
    if (id) setReviews(await api(`/submissions/${id}/reviews`));
  });

  useEffect(() => {
    run("Loading…", async () => {
      const [rubricList, submissionList] = await Promise.all([api("/rubrics"), api("/submissions")]);
      setRubrics(rubricList);
      setSubmissions(submissionList);
      if (submissionList.length) await openSubmission(submissionList[0]._id);
    });
  }, []);

  function createRubric(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run("Saving rubric…", async () => {
      const rubric = await api("/rubrics", "POST", { ...data, criteria: parseCriteria(data.criteria) });
      setRubrics((list) => [rubric, ...list]);
      form.reset();
    });
  }

  function createSubmission(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run("Saving submission…", async () => {
      const submission = await api("/submissions", "POST", data);
      setSubmissions((list) => [submission, ...list]);
      setSelectedId(submission._id);
      setReviews([]);
      form.reset();
    });
  }

  const requestDraft = () => run("Drafting review…", async () => {
    const draft = await api(`/submissions/${selectedId}/reviews`, "POST");
    setReviews((list) => [draft, ...list]);
  });

  function approve(event, id) {
    event.preventDefault();
    const finalFeedback = new FormData(event.currentTarget).get("finalFeedback");
    run("Approving…", async () => {
      const approved = await api(`/reviews/${id}/approve`, "PATCH", { finalFeedback });
      setReviews((list) => list.map((r) => (r._id === id ? approved : r)));
      setSubmissions((list) => list.map((s) => (s._id === selectedId ? { ...s, status: "reviewed" } : s)));
    });
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy}</p>
      <section>
        <h2>New rubric</h2>
        <form onSubmit={createRubric}>
          <label>Title<input name="title" required maxLength={200} /></label>
          <label>Assignment instructions<textarea name="assignmentInstructions" required maxLength={5000} /></label>
          <label>Criteria, one per line as "name: description"
            <textarea name="criteria" required defaultValue={sampleCriteria} />
          </label>
          <button disabled={!!busy}>Save rubric</button>
        </form>
      </section>
      <section>
        <h2>New submission</h2>
        <form onSubmit={createSubmission}>
          <label>Rubric
            <select name="rubricId" required>
              {rubrics.map((r) => <option key={r._id} value={r._id}>{r.title}</option>)}
            </select>
          </label>
          <label>Project name<input name="projectName" required maxLength={200} /></label>
          <label>Summary<textarea name="summary" required maxLength={5000} /></label>
          <label>Code excerpt (optional)<textarea className="code" name="codeExcerpt" maxLength={20000} /></label>
          <button disabled={!!busy || !rubrics.length}>Save submission</button>
        </form>
      </section>
      <section>
        <h2>Reviews</h2>
        <label>Submission
          <select value={selectedId} disabled={!!busy} onChange={(event) => openSubmission(event.target.value)}>
            <option value="">Select a submission</option>
            {submissions.map((s) => <option key={s._id} value={s._id}>{s.projectName} ({s.status})</option>)}
          </select>
        </label>
        {selected && (
          <>
            <p className="text">{selected.summary}</p>
            {selected.codeExcerpt && <pre className="text code">{selected.codeExcerpt}</pre>}
            <button disabled={!!busy} onClick={requestDraft}>Generate AI draft</button>
          </>
        )}
        {reviews.map((r) => (
          <article key={r._id}>
            <h3>{r.status === "approved" ? "Approved feedback" : "AI draft, not released"}</h3>
            {r.status === "approved" ? (
              <>
                <p className="text">{r.finalFeedback}</p>
                <details><summary>Original AI draft</summary><p className="text">{r.draftFeedback}</p></details>
              </>
            ) : (
              <form onSubmit={(event) => approve(event, r._id)}>
                <label>Final feedback, edit before approving
                  <textarea name="finalFeedback" required maxLength={20000} rows={12} defaultValue={r.draftFeedback} />
                </label>
                <button disabled={!!busy}>Approve feedback</button>
              </form>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
