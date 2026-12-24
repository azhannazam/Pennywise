// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { badJson, json, readJson, requireUser } from "@/lib/apiAuth";
import UserModel from "@/model/User";
import { usernameValidation } from "@/schemas/signUpSchema";
import { DEFAULT_CURRENCY, isCurrencyCode } from "@/lib/currency";

// PUT /api/user/update-profile  { fullName?, username?, monthlySalary?, currency? }
export async function PUT(req: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const { user } = auth;

    const body = await readJson(req);
    if (!body) return badJson();
    const { fullName, username, monthlySalary, currency } = body as Record<string, any>;

    if (typeof fullName === "string" && fullName.trim()) {
      user.fullName = fullName.trim();
    }

    if (typeof username === "string" && username.trim() && username.trim() !== user.username) {
      const parsed = usernameValidation.safeParse(username.trim());
      if (!parsed.success) {
        return json({ success: false, message: parsed.error.issues[0].message }, 400);
      }
      const taken = await UserModel.exists({
        username: parsed.data,
        _id: { $ne: user._id },
      });
      if (taken) {
        return json({ success: false, message: "That username is already taken" }, 409);
      }
      user.username = parsed.data;
    }

    // 0 is a valid salary (the old `monthlySalary || old` check ignored it).
    if (monthlySalary !== undefined && monthlySalary !== null && monthlySalary !== "") {
      const salary = Number(monthlySalary);
      if (!Number.isFinite(salary) || salary < 0) {
        return json({ success: false, message: "Monthly salary must be 0 or more" }, 400);
      }
      user.monthlySalary = salary;
    }

    // A value outside the list (e.g. from a manual database edit) would fail the
    // model's check on save, so replace it with the default first.
    if (!isCurrencyCode(user.currency)) {
      user.currency = DEFAULT_CURRENCY;
    }

    if (currency !== undefined && currency !== null && currency !== "") {
      if (!isCurrencyCode(currency)) {
        return json({ success: false, message: "Pick a currency from the list" }, 400);
      }
      user.currency = currency;
    }

    await user.save();

    return json({
      success: true,
      message: "User details updated successfully",
      data: { username: user.username, fullName: user.fullName, currency: user.currency },
    });
  } catch (error) {
    console.error("Error updating user details:", error);
    return json({ success: false, message: "Error updating user details" }, 500);
  }
}
