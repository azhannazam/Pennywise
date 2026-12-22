// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import BudgetModel from "@/model/Budget";
import mongoose from "mongoose";

// DELETE /api/budget/delete-budget/:budgetId?name=CategoryName — removes one category.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ budgetId: string }> }
) {
  // Next.js 15: route params arrive as a Promise.
  const { budgetId } = await params;
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const categoryName = new URL(request.url).searchParams.get("name");
    if (!categoryName) {
      return json({ success: false, message: "Category name is required" }, 400);
    }
    if (!mongoose.Types.ObjectId.isValid(budgetId)) {
      return json({ success: false, message: "Budget not found" }, 404);
    }

    // Only match a budget that belongs to the logged-in user.
    const budget = await BudgetModel.findOne({
      _id: budgetId,
      user: auth.userId,
    });
    if (!budget) {
      return json({ success: false, message: "Budget not found" }, 404);
    }

    const before = budget.categories.length;
    budget.categories = budget.categories.filter(
      (category) => category.name !== categoryName
    );
    if (budget.categories.length === before) {
      return json({ success: false, message: "Category not found" }, 404);
    }
    await budget.save();

    return json({ success: true, message: "Budget category deleted" });
  } catch (error) {
    console.error("Error deleting budget:", error);
    return json({ success: false, message: "Error deleting budget" }, 500);
  }
}
