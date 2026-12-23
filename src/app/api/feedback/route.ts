// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";
// The AI can take a while to answer. Vercel's free plan allows up to 60 seconds.
export const maxDuration = 60;

import { badJson, json, readJson, requireUser } from "@/lib/apiAuth";
import { parseDay } from "@/lib/budget";
import { GeminiError, generateText } from "@/lib/gemini";
import BudgetModel from "@/model/Budget";
import ExpenseModel from "@/model/Expense";
import SaveGoalModel from "@/model/SaveGoal";

const DAY_MS = 24 * 60 * 60 * 1000;

// POST /api/feedback  { startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD" }
// AI-Powered Expense Optimization: personalised advice from the user's own data.
export async function POST(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const { user, userId } = auth;

    const body = await readJson(req);
    if (!body) return badJson();
    const { startDate, endDate } = body as Record<string, unknown>;

    // Dates arrive as "YYYY-MM-DD". Expenses are stored at UTC midnight of their day,
    // so compare whole UTC days: [start day 00:00, day after end 00:00).
    const start = parseDay(startDate);
    const end = parseDay(endDate);
    if (!start || !end) {
      return json({ success: false, message: "Please pick a start and an end date" }, 400);
    }
    if (end < start) {
      return json({ success: false, message: "End date must be after start date" }, 400);
    }

    const expensesByCategory = await ExpenseModel.aggregate<{
      _id: string;
      totalAmount: number;
      count: number;
    }>([
      { $match: { user: userId, date: { $gte: start, $lt: new Date(end.getTime() + DAY_MS) } } },
      { $group: { _id: "$category", totalAmount: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $sort: { totalAmount: -1 } },
    ]);

    if (expensesByCategory.length === 0) {
      return json(
        {
          success: false,
          message:
            "No expenses between these dates. Add some expenses (or pick other dates) and try again.",
        },
        400
      );
    }

    // A savings goal and a budget are optional: feedback still works without them.
    const [saveGoal, budget] = await Promise.all([
      SaveGoalModel.findOne({ user: userId }),
      BudgetModel.findOne({ user: userId }),
    ]);
    const monthlySalary = user.monthlySalary ?? 0;
    const currency = user.currency || "USD";
    const currentSave = Math.max(0, saveGoal?.currentSave ?? 0);
    const goalAmount = saveGoal?.goalAmount ?? 0;
    const days = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
    const totalSpent = expensesByCategory.reduce((sum, c) => sum + c.totalAmount, 0);

    const limits = new Map((budget?.categories ?? []).map((c) => [c.name, c.limit]));
    const categoryLines = expensesByCategory
      .map((c) => {
        const limit = limits.get(c._id);
        return `  - ${c._id}: ${c.totalAmount.toFixed(2)} ${currency} over ${c.count} expense(s)${
          limit ? `, monthly budget limit ${limit} ${currency}` : ", no budget limit set"
        }`;
      })
      .join("\n");

    const prompt = `You are a friendly personal-finance assistant inside the Pennywise app.
Give practical, personalised advice to help this user spend wisely and reach their savings goal.
Use only the data below. All amounts are in ${currency}. Do not invent numbers.

User's data:
- Period analysed: ${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)} (${days} day(s))
- Monthly salary: ${monthlySalary > 0 ? monthlySalary : "not set (they can add it on the Profile page)"}
- Current savings: ${currentSave}
- Savings goal: ${goalAmount > 0 ? goalAmount : "not set"}
- Total spent in the period: ${totalSpent.toFixed(2)}
- Spending by category:
${categoryLines}

Answer in Markdown with these sections, using headings (##) and bullet points:
## Income Overview
## Savings Potential
## Expense Analysis
(one bullet per category: compare with its budget limit when there is one)
## Recommendations
(3 to 6 specific, actionable tips that name categories and amounts)
## Time to Goal Achievement
(estimate how many months to reach the savings goal at this rate; if the salary or goal is missing, say what to add to get an estimate)

Keep it concise and encouraging.`;

    const recommendations = await generateText(prompt);

    return json(
      {
        success: true,
        message: "Expenses calculated and recommendations generated successfully",
        data: {
          expensesByCategory,
          monthlySalary,
          currentSave,
          goalAmount,
          currency,
          totalSpent,
          recommendations,
        },
      },
      201
    );
  } catch (error) {
    if (error instanceof GeminiError) {
      return json({ success: false, message: error.message }, 502);
    }
    console.error("Error generating feedback:", error);
    return json({ success: false, message: "Error generating feedback" }, 500);
  }
}
