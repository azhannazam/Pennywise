import ExpenseModel from "@/model/Expense";
import mongoose from "mongoose";

/**
 * Total spent per category for one user between `start` (inclusive) and `end`
 * (exclusive), calculated from the actual expenses. This replaces the old running
 * "spent" counter on the budget, which drifted when expenses were deleted or edited.
 */
export async function spentByCategory(
  userId: mongoose.Types.ObjectId,
  start: Date,
  end: Date
): Promise<Map<string, number>> {
  const rows = await ExpenseModel.aggregate<{ _id: string; total: number }>([
    { $match: { user: userId, date: { $gte: start, $lt: end } } },
    { $group: { _id: "$category", total: { $sum: "$amount" } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.total]));
}

/** Parses "YYYY-MM-DD" (or any date string). Empty means today. Returns null if invalid. */
export function parseExpenseDate(value: unknown): Date | null {
  if (value === undefined || value === null || value === "") {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}
