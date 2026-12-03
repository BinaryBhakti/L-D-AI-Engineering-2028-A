import { z } from "zod";
import { loggedTool, nonEmpty } from "./tools.js";

const expenses = [
  ["food", 450], ["travel", 1200], ["shopping", 2500], ["food", 800],
  ["entertainment", 1500], ["travel", 600], ["food", 950], ["shopping", 3000],
  ["utilities", 1800], ["entertainment", 700],
];
const budget = 20000;
const breakdown = new Map();
for (const [category, amount] of expenses) {
  breakdown.set(category, (breakdown.get(category) ?? 0) + amount);
}
const total = expenses.reduce((sum, [, amount]) => sum + amount, 0);
const remaining = budget - total;

export const expenseTools = [
  loggedTool("get_total_expenses", "Get total spending in INR.", z.object({}), () => ({ total })),
  loggedTool("get_category_expenses", "Get spending for one category in INR.",
    z.object({ category: nonEmpty }), ({ category }) => {
      const amount = breakdown.get(category.toLowerCase());
      return amount === undefined ? { found: false } : { amount };
    }),
  loggedTool("get_expense_breakdown", "Get spending by category in INR for comparisons and suggestions.",
    z.object({}), () => Object.fromEntries(breakdown)),
  loggedTool("get_budget_status", "Get budget, spending and remaining INR. Supply proposedAmount to check a purchase.",
    z.object({ proposedAmount: z.number().nonnegative().optional() }), ({ proposedAmount }) => ({
      budget, total, remaining,
      ...(proposedAmount === undefined ? {} : {
        remainingAfterPurchase: remaining - proposedAmount,
        exceedsBudgetBy: Math.max(0, proposedAmount - remaining),
      }),
    })),
];

export const expenseInstructions = `Use tools for all claims about simulated expenses and budget.
Use the breakdown for spending comparisons and suggestions. For proposed purchases, pass the amount to the budget tool.
All amounts are INR. Explain missing categories and base suggestions on actual spending.`;
