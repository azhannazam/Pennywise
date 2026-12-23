// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { badJson, json, readJson } from "@/lib/apiAuth";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";

// After this many wrong codes the code stops working, so it can't be guessed.
const MAX_ATTEMPTS = 5;

export async function POST(request: Request) {
  try {
    await dbConnect();

    const body = await readJson(request);
    if (!body) return badJson();
    const { username, code } = body as Record<string, unknown>;
    if (typeof username !== "string" || typeof code !== "string" || !code.trim()) {
      return json({ success: false, message: "Enter the verification code" }, 400);
    }

    let decodedUsername = username;
    try {
      decodedUsername = decodeURIComponent(username);
    } catch {
      // not URL-encoded: use as is
    }

    const user = await UserModel.findOne({ username: decodedUsername });
    if (!user) {
      return json({ success: false, message: "User not found" }, 404);
    }
    if (user.isVerified) {
      return json({ success: true, message: "Account is already verified" }, 200);
    }

    // Reserve one attempt atomically BEFORE comparing, so even many guesses sent at
    // the same moment get at most MAX_ATTEMPTS comparisons per code.
    const attempt = await UserModel.findOneAndUpdate(
      {
        _id: user._id,
        isVerified: false,
        verifyCodeExpiry: { $gt: new Date() },
        // $not also matches accounts created before this field existed.
        verifyAttempts: { $not: { $gte: MAX_ATTEMPTS } },
      },
      // Pipeline update so a missing, null or corrupted counter counts as 0
      // ($inc fails on null or non-numbers).
      [{ $set: { verifyAttempts: { $add: [{ $convert: { input: "$verifyAttempts", to: "double", onError: 0, onNull: 0 } }, 1] } } }],
      { returnDocument: "after", updatePipeline: true }
    );
    if (!attempt) {
      return json(
        {
          success: false,
          message:
            "This code can no longer be used: it has expired or too many wrong codes were entered. Please sign up again to get a new code (if you entered 5 wrong codes, you can sign up again once the 1-hour code time is over).",
        },
        400
      );
    }

    if (attempt.verifyCode === code.trim()) {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { isVerified: true, verifyAttempts: 0 } }
      );
      return json({ success: true, message: "Account verified successfully" }, 200);
    }

    const left = MAX_ATTEMPTS - attempt.verifyAttempts;
    if (left <= 0) {
      return json(
        {
          success: false,
          message: "Too many wrong codes. Please sign up again once the code expires (codes last 1 hour).",
        },
        400
      );
    }
    return json(
      {
        success: false,
        message: `Incorrect verification code. ${left} attempt${left === 1 ? "" : "s"} left.`,
      },
      400
    );
  } catch (error) {
    console.error("Error verifying user: ", error);
    return json({ success: false, message: "Error verifying user" }, 500);
  }
}
