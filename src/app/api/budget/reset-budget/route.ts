// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { badJson, json, readJson, requireUser } from "@/lib/apiAuth";
import BudgetModel from "@/model/Budget";

// PUT /api/budget/reset-budget  { category, limit }  — changes a category's limit.
// (Spending is now calculated per month from expenses, so there is no counter to reset.)
export async function PUT(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const body = await readJson(req);
    if (!body) return badJson();
    const { category, limit } = body as Record<string, any>;
    const newLimit = Number(limit);
    if (typeof category !== "string" || !Number.isFinite(newLimit) || newLimit <= 0) {
      return json(
        { success: false, message: "A category and a limit greater than 0 are required" },
        400
      );
    }

    const budget = await BudgetModel.findOne({ user: auth.userId });
    if (!budget) {
      return json({ success: false, message: "Budget not found" }, 404);
    }

    // Edit the existing sub-document in place. (The old code spread the Mongoose
    // sub-document into a plain object, which loses fields such as `name`.)
    const cat = budget.categories.find((c) => c.name === category);
    if (!cat) {
      return json({ success: false, message: "Category not found" }, 404);
    }
    cat.limit = newLimit;

    await budget.save();

    return json({ success: true, message: "Budget limit updated" });
  } catch (error) {
    console.error("Error updating budget category:", error);
    return json(
      { success: false, message: "Error updating budget category" },
      500
    );
  }
}
