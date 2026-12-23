// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import NotificationModel from "@/model/Notifications";

// GET /api/notifications — budget-limit alerts from the last 30 days, newest first.
// Returns { categories: [...] } so the header can list every alert (the old code
// used findOne and only ever showed a single one).
export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const since = new Date(Date.now() - 30 * 86400000);
    const docs = await NotificationModel.find({
      user: auth.userId,
      "categories.date": { $gte: since },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const categories = docs
      .flatMap((d) => d.categories)
      .filter((c) => new Date(c.date) >= since)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return json({
      success: true,
      message: "Notifications fetched successfully",
      data: { categories },
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return json({ success: false, message: "Error fetching notifications" }, 500);
  }
}
