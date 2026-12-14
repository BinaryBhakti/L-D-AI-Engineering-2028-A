import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import InterviewPrep from "./InterviewPrep.jsx";
import ProjectReviewer from "./ProjectReviewer.jsx";
import "./styles.css";

const pages = { "Interview preparation": InterviewPrep, "Project reviewer": ProjectReviewer };

function App() {
  const [page, setPage] = useState("Interview preparation");
  const Page = pages[page];
  return (
    <>
      <nav>
        {Object.keys(pages).map((name) => (
          <button key={name} aria-current={name === page ? "page" : undefined} onClick={() => setPage(name)}>{name}</button>
        ))}
      </nav>
      <main><h1>{page}</h1><Page /></main>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
