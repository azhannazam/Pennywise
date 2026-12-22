// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import ExpenseModel from "@/model/Expense";
import mongoose from "mongoose";

// DELETE /api/expense/delete-expense/:expenseId
// Budget spending is calculated from expenses, so nothing else needs updating.
export async function DELETE(
  _request: Request,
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

    // Only delete an expense that belongs to the logged-in user.
    const deleted = await ExpenseModel.findOneAndDelete({
      _id: expenseId,
      user: auth.userId,
    });
    if (!deleted) {
      return json({ success: false, message: "Expense not found" }, 404);
    }

    return json({ success: true, message: "Expense deleted successfully" });
  } catch (error) {
    console.error("Error deleting expense:", error);
    return json({ success: false, message: "Error deleting expense" }, 500);
  }
}
