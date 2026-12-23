// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, monthRange, requireUser } from "@/lib/apiAuth";
import { spentByCategory } from "@/lib/budget";
import BudgetModel from "@/model/Budget";

// GET /api/budget/get-budget?month=YYYY-MM  (month defaults to the current month)
// Returns the user's budget categories with "spent" calculated for that month.
export async function GET(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const budget = await BudgetModel.findOne({ user: auth.userId }).lean();
    if (!budget) {
      return json(
        { success: false, message: "No budget found for this user" },
        404
      );
    }

    const month = new URL(req.url).searchParams.get("month");
    const { start, end } = monthRange(month);
    const spent = await spentByCategory(auth.userId, start, end);

    return json({
      success: true,
      message: "Budget fetched successfully",
      data: {
        ...budget,
        categories: budget.categories.map((cat) => ({
          ...cat,
          spent: spent.get(cat.name) ?? 0,
        })),
      },
    });
  } catch (error) {
    console.error("Error fetching budget:", error);
    return json({ success: false, message: "Error fetching budget" }, 500);
  }
}
