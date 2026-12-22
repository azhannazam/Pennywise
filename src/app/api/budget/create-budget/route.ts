// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { badJson, escapeRegex, json, readJson, requireUser } from "@/lib/apiAuth";
import BudgetModel from "@/model/Budget";
import { budgetSchema } from "@/schemas/budgetSchema";

// POST /api/budget/create-budget  { name, limit }  — adds a budget category.
export async function POST(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const body = await readJson(req);
    if (!body) return badJson();
    const parsed = budgetSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { success: false, message: parsed.error.issues[0].message },
        400
      );
    }
    const name = parsed.data.name.trim();
    const { limit } = parsed.data;

    // 1) Make sure the user has a budget document. Upsert is atomic, and the unique
    //    index on `user` turns a parallel duplicate insert into an error we retry once.
    const now = new Date();
    const ensureBudget = () =>
      BudgetModel.updateOne(
        { user: auth.userId },
        {
          $setOnInsert: {
            user: auth.userId,
            month: now.toLocaleString("en-US", { month: "long" }),
            year: now.getFullYear(),
            categories: [],
          },
        },
        { upsert: true }
      );
    try {
      await ensureBudget();
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
      await ensureBudget();
    }

    // 2) Add the category only if no category with the same name (any letter case)
    //    exists. Doing the check inside the update makes it safe for parallel requests.
    const budget = await BudgetModel.findOneAndUpdate(
      {
        user: auth.userId,
        "categories.name": {
          $not: new RegExp(`^${escapeRegex(name)}$`, "i"),
        },
      },
      {
        $push: {
          categories: { $each: [{ name, limit, spent: 0 }], $position: 0 },
        },
      },
      { returnDocument: "after" }
    );
    if (!budget) {
      return json(
        { success: false, message: "A category with this name already exists." },
        400
      );
    }

    return json(
      { success: true, message: "Budget category created", budget },
      201
    );
  } catch (error) {
    console.error("Error creating budget:", error);
    return json({ success: false, message: "Error creating budget" }, 500);
  }
}
