import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createModel } from "./lib/llm.js";

const { MONGO_URI, PORT = 3002 } = process.env;
if (!MONGO_URI) throw new Error("Set MONGO_URI in .env");

const app = createApp(createModel(process.env));
await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
app.listen(PORT, "127.0.0.1", () => console.info(`Week 2 API listening on http://127.0.0.1:${PORT}`));
