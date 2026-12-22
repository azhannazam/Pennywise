// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import BudgetModel from "@/model/Budget";
import { budgetSchema } from "@/schemas/budgetSchema";

// POST /api/budget/create-budget  { name, limit }  — adds a budget category.
export async function POST(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const parsed = budgetSchema.safeParse(await req.json());
    if (!parsed.success) {
      return json(
        { success: false, message: parsed.error.issues[0].message },
        400
      );
    }
    const name = parsed.data.name.trim();
    const { limit } = parsed.data;

    let budget = await BudgetModel.findOne({ user: auth.userId });

    if (budget) {
      const exists = budget.categories.some(
        (c) => c.name.toLowerCase() === name.toLowerCase()
      );
      if (exists) {
        return json(
          { success: false, message: "A category with this name already exists." },
          400
        );
      }
      budget.categories.unshift({ name, limit, spent: 0 });
    } else {
      const now = new Date();
      budget = new BudgetModel({
        user: auth.userId,
        month: now.toLocaleString("en-US", { month: "long" }),
        year: now.getFullYear(),
        categories: [{ name, limit, spent: 0 }],
      });
    }

    await budget.save();

    return json(
      { success: true, message: "Budget category created", budget },
      201
    );
  } catch (error) {
    console.error("Error creating budget:", error);
    return json({ success: false, message: "Error creating budget" }, 500);
  }
}
