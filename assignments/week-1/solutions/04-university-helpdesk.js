import { z } from "zod";
import { loggedTool, nonEmpty } from "./tools.js";

const policies = new Map([
  ["attendance", "Students must maintain a minimum attendance of 75%."],
  ["examination", "End-term examinations begin on December 15."],
  ["fees", "The semester fee payment deadline is December 5."],
  ["library", "The library is open from 8 AM to 10 PM."],
  ["assignments", "Late submissions carry a penalty of 10% per day."],
  ["scholarship", "Students with a CGPA above 9 are eligible to apply for a merit scholarship."],
]);

export const universityTool = loggedTool(
  "get_university_information",
  "Look up a policy by topic: attendance, examination, fees, library, assignments or scholarship.",
  z.object({ topic: nonEmpty }),
  ({ topic }) => policies.get(topic.toLowerCase()) ?? "University information unavailable for this topic.",
);

export const universityInstructions = `Use the university lookup for every university policy claim.
Map paraphrases to the closest topic and retrieve each applicable policy for multi-topic questions.
Say when information is unavailable. Do not invent consequences or guarantee scholarships.`;
