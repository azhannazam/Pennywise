// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, monthRange, requireUser } from "@/lib/apiAuth";
import { parseExpenseDate, spentByCategory } from "@/lib/budget";
import BudgetModel from "@/model/Budget";
import ExpenseModel from "@/model/Expense";
import NotificationModel from "@/model/Notifications";

// POST /api/expense/create-expense  { description, amount, date, category }
export async function POST(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const { description, amount, date, category } = await req.json();

    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      return json({ success: false, message: "Amount must be greater than 0" }, 400);
    }
    if (typeof category !== "string" || !category.trim()) {
      return json({ success: false, message: "Please select a category" }, 400);
    }
    const expenseDate = parseExpenseDate(date);
    if (!expenseDate) {
      return json({ success: false, message: "Invalid date" }, 400);
    }

    // Check the budget BEFORE saving, so we never save an expense and then report failure.
    const budget = await BudgetModel.findOne({ user: auth.userId });
    const budgetCategory = budget?.categories.find((c) => c.name === category);
    if (!budgetCategory) {
      return json(
        {
          success: false,
          message: "Create a budget category first, then add expenses to it.",
        },
        400
      );
    }

    // Spending in this category for the expense's month, before this expense.
    const month = `${expenseDate.getUTCFullYear()}-${String(
      expenseDate.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    const { start, end } = monthRange(month);
    const spentBefore =
      (await spentByCategory(auth.userId, start, end)).get(category) ?? 0;

    const newExpense = await ExpenseModel.create({
      user: auth.userId,
      description: typeof description === "string" ? description.trim() : "",
      amount: value,
      date: expenseDate,
      category,
    });

    // Notify only at the moment the limit is crossed, not on every later expense.
    const limit = budgetCategory.limit;
    const spentAfter = spentBefore + value;
    if (limit > 0 && spentBefore < limit && spentAfter >= limit) {
      await NotificationModel.create({
        user: auth.userId,
        categories: [{ name: category, limit, spent: spentAfter, date: new Date() }],
      });
    }

    return json(
      { success: true, message: "Expense created successfully", data: newExpense },
      201
    );
  } catch (error) {
    console.error("Error creating expense:", error);
    return json({ success: false, message: "Error creating expense" }, 500);
  }
}
