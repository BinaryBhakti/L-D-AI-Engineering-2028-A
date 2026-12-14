import React, { useEffect, useState } from "react";
import { api, useAction } from "./api.js";

export default function InterviewPrep() {
  const { busy, error, run } = useAction();
  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfileId] = useState("");
  const [practice, setPractice] = useState(null);
  const [reviews, setReviews] = useState([]);

  const openProfile = (id) => run("Loading…", async () => {
    setProfileId(id);
    setPractice(null);
    setReviews([]);
    setReviews(await api(`/profiles/${id}/reviews`));
  });

  useEffect(() => {
    run("Loading…", async () => {
      const list = await api("/profiles");
      setProfiles(list);
      if (list.length) await openProfile(list[0]._id);
    });
  }, []);

  function createProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run("Saving profile…", async () => {
      const profile = await api("/profiles", "POST", {
        ...data, topics: data.topics.split(",").map((topic) => topic.trim()).filter(Boolean),
      });
      setProfiles((list) => [profile, ...list]);
      setProfileId(profile._id);
      setPractice(null);
      setReviews([]);
      form.reset();
    });
  }

  function generate(event) {
    event.preventDefault();
    const questionCount = Number(new FormData(event.currentTarget).get("questionCount"));
    run("Generating questions…", async () => {
      setPractice(await api("/practice/generate", "POST", { profileId, questionCount }));
    });
  }

  function review(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run("Evaluating answer…", async () => {
      const saved = await api("/practice/review", "POST", { profileId, ...data });
      setReviews((list) => [saved, ...list]);
      form.reset();
    });
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy}</p>
      <section>
        <h2>New profile</h2>
        <form onSubmit={createProfile}>
          <label>Role<input name="role" required maxLength={100} placeholder="Frontend Developer" /></label>
          <label>Experience level
            <select name="experienceLevel"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
          </label>
          <label>Topics (comma separated)<input name="topics" required placeholder="JavaScript, React, browser APIs" /></label>
          <button disabled={!!busy}>Create profile</button>
        </form>
      </section>
      {profileId && (
        <>
          <section>
            <h2>Practice</h2>
            <label>Profile
              <select value={profileId} disabled={!!busy} onChange={(event) => openProfile(event.target.value)}>
                {profiles.map((p) => (
                  <option key={p._id} value={p._id}>{p.role}, {p.experienceLevel} ({p.topics.join(", ")})</option>
                ))}
              </select>
            </label>
            <form onSubmit={generate}>
              <label>Number of questions<input name="questionCount" type="number" min="1" max="10" defaultValue="5" required /></label>
              <button disabled={!!busy}>Generate questions</button>
            </form>
            {practice && <p className="text">{practice.questionsText}</p>}
          </section>
          <section>
            <h2>Answer a question</h2>
            <form onSubmit={review}>
              <label>Question<input name="question" required maxLength={2000} /></label>
              <label>Your answer<textarea name="answer" required maxLength={10000} /></label>
              <button disabled={!!busy}>Evaluate answer</button>
            </form>
          </section>
          <section>
            <h2>Feedback history</h2>
            {!reviews.length && <p>No saved feedback for this profile.</p>}
            {reviews.map((r) => (
              <article key={r._id}>
                <h3>{r.question}</h3>
                <p className="text"><strong>Your answer:</strong> {r.answer}</p>
                <p className="text">{r.feedback}</p>
                <small>{new Date(r.createdAt).toLocaleString()}</small>
              </article>
            ))}
          </section>
        </>
      )}
    </>
  );
}
