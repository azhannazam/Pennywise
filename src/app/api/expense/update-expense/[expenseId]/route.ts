// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { badJson, json, readJson, requireUser } from "@/lib/apiAuth";
import { notifyIfOverLimit, parseExpenseDate } from "@/lib/budget";
import BudgetModel from "@/model/Budget";
import ExpenseModel from "@/model/Expense";
import mongoose from "mongoose";

// PUT /api/expense/update-expense/:expenseId  { description?, amount?, date?, category? }
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ expenseId: string }> }
) {
  // Next.js 15: route params arrive as a Promise.
  const { expenseId } = await params;
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    if (!mongoose.Types.ObjectId.isValid(expenseId)) {
      return json({ success: false, message: "Expense not found" }, 404);
    }

    const expense = await ExpenseModel.findOne({
      _id: expenseId,
      user: auth.userId,
    });
    if (!expense) {
      return json({ success: false, message: "Expense not found" }, 404);
    }

    const body = await readJson(request);
    if (!body) return badJson();
    const { description, amount, date, category } = body as Record<string, any>;

    if (amount !== undefined) {
      const value = Number(amount);
      if (!Number.isFinite(value) || value <= 0) {
        return json({ success: false, message: "Amount must be greater than 0" }, 400);
      }
      expense.amount = value;
    }

    if (date !== undefined) {
      const parsed = date === null || date === "" ? null : parseExpenseDate(date);
      if (!parsed) {
        return json({ success: false, message: "Invalid date" }, 400);
      }
      expense.date = parsed;
    }

    if (category !== undefined && category !== expense.category) {
      const budget = await BudgetModel.findOne({ user: auth.userId });
      if (!budget?.categories.some((c) => c.name === category)) {
        return json({ success: false, message: "Unknown budget category" }, 400);
      }
      expense.category = category;
    }

    if (typeof description === "string") {
      expense.description = description.trim();
    }

    await expense.save();

    // An edit can push the category over its limit too.
    // The expense is already saved; a failed notification must not report an error.
    await notifyIfOverLimit(auth.userId, expense.category, expense.date).catch((err) =>
      console.error("Could not create limit notification:", err)
    );

    return json({
      success: true,
      message: "Expense updated successfully",
      data: expense,
    });
  } catch (error) {
    console.error("Error updating expense:", error);
    return json({ success: false, message: "Error updating expense" }, 500);
  }
}
