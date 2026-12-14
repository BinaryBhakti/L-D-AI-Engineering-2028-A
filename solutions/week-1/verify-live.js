import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { scenarios } from "./scenarios.js";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
let failures = 0;
for (const [path, cases] of Object.entries(scenarios)) {
  for (const [name, request, expected] of cases) {
    // The Gemini free tier allows 15 requests a minute and one agent answer can use several.
    if (expected) await wait(13_000);
    try {
      const res = await fetch(base + path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(90_000),
      });
      const body = await res.json();
      assert.equal(res.status, expected ? 200 : 400);
      if (expected) {
        assert.deepEqual(Object.keys(body), ["response"]);
        assert.match(body.response, expected);
        if (path === "/career/analyze" || name === "External comparison") {
          assert.match(body.response, /https?:\/\//);
        }
      }
      console.log("HTTP_EVIDENCE " + JSON.stringify({ path, name, request, status: res.status, body }));
    } catch (error) {
      failures++;
      console.error(`FAIL ${path} · ${name}: ${error.message}`);
    }
  }
}
process.exitCode = failures ? 1 : 0;
