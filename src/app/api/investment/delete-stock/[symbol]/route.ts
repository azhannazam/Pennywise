// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import StockModel from "@/model/Stock";

// DELETE /api/investment/delete-stock/:symbol  (also accepts ?id=<stock _id>)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ symbol: string }> }
) {
  // Next.js 15: route params arrive as a Promise.
  const { symbol: rawSymbol } = await params;
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    // Next.js has already decoded the URL segment; decoding again breaks on "%".
    const symbol = rawSymbol;
    const id = new URL(request.url).searchParams.get("id");

    const userStocks = await StockModel.findOne({ user: auth.userId });
    if (!userStocks) {
      return json({ success: false, message: "No saved stocks found" }, 404);
    }

    // Prefer the exact row id (the same symbol can be saved more than once).
    const index = userStocks.stocks.findIndex((s) =>
      id ? String((s as { _id?: unknown })._id) === id : s.symbol === symbol
    );
    if (index === -1) {
      return json({ success: false, message: "Stock not found" }, 404);
    }

    userStocks.stocks.splice(index, 1);
    await userStocks.save();

    return json({ success: true, message: "Stock deleted successfully" });
  } catch (error) {
    console.error("Error deleting stock:", error);
    return json({ success: false, message: "Error deleting stock" }, 500);
  }
}
