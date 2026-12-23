import { monthRange } from "@/lib/apiAuth";
import BudgetModel from "@/model/Budget";
import ExpenseModel from "@/model/Expense";
import NotificationModel from "@/model/Notifications";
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

/**
 * Parses a "YYYY-MM-DD" day into UTC midnight of that day. Empty means today.
 * Anything else (other formats, numbers, impossible days like 2026-02-31) returns null.
 */
export function parseExpenseDate(value: unknown): Date | null {
  if (value === undefined || value === null || value === "") {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }
  return parseDay(value);
}

/** Strict "YYYY-MM-DD" to UTC midnight, or null. */
export function parseDay(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== mo - 1 ||
    date.getUTCDate() !== d
  ) {
    return null; // e.g. 2026-02-31
  }
  return date;
}

/** "YYYY-MM" of a date, in UTC. */
export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Sends one "limit reached" notification when spending in `category` for the month
 * of `date` is at or over its limit. Call it after saving or editing an expense.
 *
 * Each category records which "month:limit" pairs were already notified, and the
 * record is claimed with one atomic update. So however many expenses are saved at
 * the same moment, exactly one of them sends the notification. Raising the limit
 * makes a new pair, so crossing the new limit notifies again.
 */
export async function notifyIfOverLimit(
  userId: mongoose.Types.ObjectId,
  category: string,
  date: Date
): Promise<void> {
  const budget = await BudgetModel.findOne({ user: userId });
  const budgetCategory = budget?.categories.find((c) => c.name === category);
  if (!budget || !budgetCategory || !(budgetCategory.limit > 0)) return;

  const month = monthKey(date);
  const { start, end } = monthRange(month);
  const spent = (await spentByCategory(userId, start, end)).get(category) ?? 0;
  const limit = budgetCategory.limit;
  if (spent < limit) return;

  const key = `${month}:${limit}`;
  const claim = await BudgetModel.updateOne(
    {
      _id: budget._id,
      categories: { $elemMatch: { name: category, notified: { $ne: key } } },
    },
    { $push: { "categories.$.notified": key } }
  );
  if (claim.modifiedCount !== 1) return; // already notified for this month and limit

  try {
    await NotificationModel.create({
      user: userId,
      categories: [{ name: category, limit, spent, date: new Date() }],
    });
  } catch (err) {
    // Give the claim back so the next expense can retry the notification.
    await BudgetModel.updateOne(
      { _id: budget._id, "categories.name": category },
      { $pull: { "categories.$.notified": key } }
    ).catch(() => {});
    throw err;
  }
}
