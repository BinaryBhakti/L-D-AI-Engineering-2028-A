import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { AIMessage, fakeModel, tool } from "langchain";
import { z } from "zod";
import { createApp } from "./app.js";
import { agentHandler } from "./agent.js";
import { reply } from "./01-customer-support.js";
import { evaluate } from "./02-interview-evaluator.js";
import { careerInstructions } from "./03-career-research.js";
import { universityInstructions, universityTool } from "./04-university-helpdesk.js";
import { expenseInstructions, expenseTools } from "./05-expense-assistant.js";
import { shoppingInstructions, shoppingTools } from "./06-shopping-advisor.js";
import { scenarios } from "./scenarios.js";

const call = (name, args = {}) => ({ name, args });
const policy = (topic) => call("get_university_information", { topic });
const category = (category) => call("get_category_expenses", { category });
const budget = (proposedAmount) => call("get_budget_status", { proposedAmount });
const product = (productName) => call("search_product", { productName });
const filter = (category, maxPrice, minRamGB) => call("filter_products", { category, maxPrice, minRamGB });
const web = call("tavily_search", { query: "sample market evidence" });

const supportAnswers = [
  "We can arrange a replacement after verification.",
  "Returns are accepted within seven days of delivery.",
  "Refunds take five to seven business days after approval.",
  "The policy does not authorize compensation. Please contact support.",
  "Orders can only be cancelled before shipment.",
];
const interviewAnswers = [
  "Score: 10/10. Correct.",
  "Score: 4/10. Missing lexical scope.",
  "Score: 1/10. A closure is a function with access to its lexical environment.",
  "Score: 0/10. The answer is unrelated.",
  "Score: 0/10. A closure is a function and retains lexical scope.",
];

function scriptedAgent(instructions, tools, cases, options) {
  const model = fakeModel();
  for (const [calls, answer, verify] of cases) {
    if (calls.length) model.respondWithTools(calls);
    model.respond((messages) => {
      const results = messages.filter((message) => message.type === "tool")
        .map((message) => message.text);
      assert.equal(results.length, calls.length);
      verify?.(results);
      return new AIMessage(answer);
    });
  }
  return agentHandler(model, instructions, tools, options);
}

test("six HTTP contracts with scripted model replies and real custom tool callbacks", async (t) => {
  const sdk = { models: { generateContent: async ({ model, contents, config }) => {
    assert.equal(model, "configured-model");
    assert.ok(JSON.parse(contents).complaint);
    assert.match(config.systemInstruction, /seven days/);
    return { text: supportAnswers.shift() };
  } } };
  const search = tool(({ query }) => {
    assert.equal(query, "sample market evidence");
    return { results: [{ url: "https://example.com/fixture" }] };
  }, {
    name: "tavily_search",
    description: "Stub search response for the offline contract test.",
    schema: z.object({ query: z.string() }),
  });
  const handlers = {
    "/support/reply": reply(sdk, "configured-model"),
    "/interview/evaluate": evaluate(fakeModel().respond(new AIMessage(interviewAnswers[0]))
      .respond(new AIMessage(interviewAnswers[1])).respond(new AIMessage(interviewAnswers[2]))
      .respond(new AIMessage(interviewAnswers[3])).respond(new AIMessage(interviewAnswers[4]))),
    "/career/analyze": scriptedAgent(careerInstructions, [search],
      Array.from({ length: 4 }, () => [[web], "Week 1. See https://fake.example/path."]), { requiresSearch: true }),
    "/helpdesk/chat": scriptedAgent(universityInstructions, [universityTool], [
      [[policy("library")], "Open until 10 PM.", ([value]) => assert.match(value, /8 AM to 10 PM/)],
      [[policy("FEES")], "December 5.", ([value]) => assert.match(value, /December 5/)],
      [[policy("attendance")], "At least 75%.", ([value]) => assert.match(value, /75%/)],
      [[policy("examination"), policy("fees")], "December 15 and December 5.", (values) => {
        assert.match(values.join(" "), /December 15.*December 5/);
      }],
      [[policy("hostel wifi")], "Information unavailable.", ([value]) => assert.match(value, /unavailable/)],
      [[policy("scholarship")], "You can apply.", ([value]) => assert.match(value, /eligible to apply/)],
    ]),
    "/expenses/chat": scriptedAgent(expenseInstructions, expenseTools, [
      [[call("get_total_expenses")], "INR 13,500.", ([value]) => assert.equal(JSON.parse(value).total, 13500)],
      [[category("Food")], "INR 2,200.", ([value]) => assert.equal(JSON.parse(value).amount, 2200)],
      [[call("get_expense_breakdown")], "Shopping.", ([value]) => assert.deepEqual(JSON.parse(value), {
        food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800,
      })],
      [[budget()], "INR 6,500 remains.", ([value]) => assert.equal(JSON.parse(value).remaining, 6500)],
      [[budget(8000)], "Exceeds budget by INR 1,500.", ([value]) => assert.equal(JSON.parse(value).exceedsBudgetBy, 1500)],
      [[call("get_expense_breakdown"), budget()], "Reduce shopping.", (values) => assert.equal(values.length, 2)],
      [[category("rent")], "No rent category.", ([value]) => assert.equal(JSON.parse(value).found, false)],
    ]),
    "/shopping/chat": scriptedAgent(shoppingInstructions, [...shoppingTools, search], [
      [[product("macbook air")], "INR 90,000.", ([value]) => assert.equal(JSON.parse(value)[0].price, 90000)],
      [[filter("laptop", 60000)], "Lenovo, ASUS and Dell. Dell is out of stock.", ([value]) =>
        assert.deepEqual(JSON.parse(value).map(({ id }) => id), [1, 2, 4])],
      [[call("check_stock", { productName: "Dell Inspiron" })], "Out of stock.", ([value]) =>
        assert.equal(JSON.parse(value)[0].available, false)],
      [[filter("laptop", 60000, 16)], "ASUS Vivobook.", ([value]) =>
        assert.deepEqual(JSON.parse(value).filter(({ stock }) => stock > 0).map(({ id }) => id), [2])],
      [[product("ASUS"), web], "ASUS Vivobook variants may differ. https://example.com/fixture"],
      [[filter("laptop", 60000), filter("accessories", 60000)], "ASUS Vivobook and Logitech Mouse cost INR 56,500."],
      [[], "An operating system manages hardware resources for applications."],
    ]),
  };

  const server = createApp(handlers).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;

  for (const [path, cases] of Object.entries(scenarios)) {
    for (const [name, request, expected] of cases) {
      await t.test(`${path} · ${name}`, async () => {
        const res = await fetch(base + path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(request),
        });
        const body = await res.json();
        assert.equal(res.status, expected ? 200 : 400);
        if (expected) {
          assert.deepEqual(Object.keys(body), ["response"]);
          assert.match(body.response, expected);
          if (path === "/career/analyze") {
            assert.match(body.response, /https:\/\/example\.com\/fixture/);
            assert.doesNotMatch(body.response, /fake\.example/);
          }
        }
        console.log("HTTP_EVIDENCE " + JSON.stringify({ path, name, request, status: res.status, body }));
      });
    }
  }

  assert.equal(supportAnswers.length, 0);
});

test("blank or failed upstream, malformed JSON, and unavailable search", async (t) => {
  const server = createApp({
    "/helpdesk/chat": async ({ prompt }) => {
      if (prompt === "error") throw new Error("private upstream information");
      return " ";
    },
  }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  for (const [body, status] of [['{"prompt":"error"}', 502], ['{"prompt":"blank"}', 502], ["{", 400]]) {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/helpdesk/chat`, {
      method: "POST", headers: { "content-type": "application/json" }, body,
    });
    assert.equal(res.status, status);
    assert.doesNotMatch(await res.text(), /private upstream information/);
  }

  const unavailable = agentHandler(fakeModel(), careerInstructions, [], { requiresSearch: true });
  assert.match(await unavailable({ targetRole: "Developer" }), /unavailable/);
  const failedSearch = tool(() => ({ error: "Simulated search failure" }), {
    name: "tavily_search", description: "Returns a simulated provider error.", schema: z.object({ query: z.string() }),
  });
  const failed = scriptedAgent(careerInstructions, [failedSearch], [[[web], "Unsupported claim"]], { requiresSearch: true });
  assert.match(await failed({ targetRole: "Developer" }), /no usable sources/);
});

test("the product filter tells the model which categories exist", async () => {
  const filterProducts = shoppingTools.find(({ name }) => name === "filter_products");
  await assert.rejects(filterProducts.invoke({ category: "laptops", maxPrice: 60000 }));
});
