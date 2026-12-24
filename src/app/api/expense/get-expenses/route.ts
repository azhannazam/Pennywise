// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { escapeRegex, json, requireUser } from "@/lib/apiAuth";
import ExpenseModel from "@/model/Expense";

// GET /api/expense/get-expenses?time=...&search=...&page=1&limit=5
export async function GET(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const searchParams = new URL(req.url).searchParams;
    const timeFilter = searchParams.get("time");
    const search = searchParams.get("search")?.trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1") || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") || "5") || 5)
    );

    const now = new Date();
    let dateFilter: Record<string, unknown> = {};
    if (timeFilter === "last 7 days") {
      dateFilter = { date: { $gte: new Date(now.getTime() - 7 * 86400000) } };
    } else if (timeFilter === "last 30 days") {
      dateFilter = { date: { $gte: new Date(now.getTime() - 30 * 86400000) } };
    } else if (timeFilter === "last month") {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      dateFilter = { date: { $gte: start, $lt: end } };
    } else if (timeFilter === "last 6 months") {
      const start = new Date(now);
      start.setMonth(start.getMonth() - 6);
      dateFilter = { date: { $gte: start } };
    } else if (timeFilter === "last year") {
      const start = new Date(now);
      start.setFullYear(start.getFullYear() - 1);
      dateFilter = { date: { $gte: start } };
    }

    const query: Record<string, unknown> = { user: auth.userId, ...dateFilter };
    if (search) {
      // Escape the text so characters like "(" or "+" don't break the search.
      // Matches the category or the description, e.g. "taxi" finds "Taxi to the airport".
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [{ category: pattern }, { description: pattern }];
    }

    const [expenses, totalExpenses] = await Promise.all([
      ExpenseModel.find(query)
        .sort({ date: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      ExpenseModel.countDocuments(query),
    ]);

    // An empty list is a normal result (not an error), so the page can clear its table.
    return json({
      success: true,
      message: expenses.length
        ? "Expenses fetched successfully"
        : "No expenses found",
      data: expenses,
      pagination: {
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalExpenses / limit)),
        totalExpenses,
      },
    });
  } catch (error) {
    console.error("Error fetching expenses:", error);
    return json({ success: false, message: "Error fetching expenses" }, 500);
  }
}
