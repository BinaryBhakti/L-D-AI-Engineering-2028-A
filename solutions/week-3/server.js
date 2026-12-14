import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createModel } from "./llm.js";
import { statelessMemory } from "./memory/1-stateless.js";
import { arrayMemory } from "./memory/2-array.js";
import { mapMemory } from "./memory/3-map.js";
import { mongoMemory } from "./memory/4-mongo.js";

const stages = { stateless: statelessMemory, array: arrayMemory, map: mapMemory, mongo: mongoMemory };
const { MEMORY = "mongo", MONGO_URI, PORT = 3003 } = process.env;
if (!Object.hasOwn(stages, MEMORY)) throw new Error(`MEMORY must be one of: ${Object.keys(stages).join(", ")}`);

const persistent = MEMORY === "mongo";
const app = createApp(createModel(process.env), stages[MEMORY](), { persistent });
if (persistent) {
  if (!MONGO_URI) throw new Error("Set MONGO_URI in .env, or use MEMORY=map");
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
}
app.listen(PORT, "127.0.0.1", () => console.info(`Tutor API (${MEMORY} memory) listening on http://127.0.0.1:${PORT}`));
