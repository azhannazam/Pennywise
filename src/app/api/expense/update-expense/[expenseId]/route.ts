// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import { parseExpenseDate } from "@/lib/budget";
import BudgetModel from "@/model/Budget";
import ExpenseModel from "@/model/Expense";
import mongoose from "mongoose";

// PUT /api/expense/update-expense/:expenseId  { description?, amount?, date?, category? }
export async function PUT(
  request: Request,
  { params }: { params: { expenseId: string } }
) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    if (!mongoose.Types.ObjectId.isValid(params.expenseId)) {
      return json({ success: false, message: "Expense not found" }, 404);
    }

    const expense = await ExpenseModel.findOne({
      _id: params.expenseId,
      user: auth.userId,
    });
    if (!expense) {
      return json({ success: false, message: "Expense not found" }, 404);
    }

    const { description, amount, date, category } = await request.json();

    if (amount !== undefined) {
      const value = Number(amount);
      if (!Number.isFinite(value) || value <= 0) {
        return json({ success: false, message: "Amount must be greater than 0" }, 400);
      }
      expense.amount = value;
    }

    if (date !== undefined && date !== "") {
      const parsed = parseExpenseDate(date);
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
