import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import mongoose from "mongoose";
import { getServerSession } from "next-auth";

/** JSON response helper used by the API routes. */
export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Reads a JSON object body. Returns null for an empty, malformed or non-object body,
 * so routes can answer 400 instead of crashing with a 500.
 */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

export const badJson = () =>
  json({ success: false, message: "Invalid request body" }, 400);

type AuthResult =
  | {
      ok: true;
      userId: mongoose.Types.ObjectId;
      user: InstanceType<typeof UserModel>;
    }
  | { ok: false; response: Response };

/**
 * Connects to the database and loads the logged-in, verified user.
 * Returns `{ ok: false, response }` with the error response to send otherwise.
 */
export async function requireUser(): Promise<AuthResult> {
  await dbConnect();

  const session = await getServerSession(authOptions);
  const id = session?.user?._id;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return {
      ok: false,
      response: json({ success: false, message: "Not authenticated" }, 401),
    };
  }

  const userId = new mongoose.Types.ObjectId(id);
  const user = await UserModel.findById(userId);
  if (!user?.isVerified) {
    return {
      ok: false,
      response: json(
        { success: false, message: "User does not exist or is not verified" },
        403
      ),
    };
  }

  return { ok: true, userId, user };
}

/**
 * Start (inclusive) and end (exclusive) of a month, in UTC. Expense dates are saved
 * as UTC midnight of the picked day, so UTC boundaries are exact on any server.
 * `month` is "YYYY-MM"; defaults to the current month.
 */
export function monthRange(month?: string | null) {
  const now = new Date();
  let year = now.getUTCFullYear();
  let monthIndex = now.getUTCMonth();

  const match = month?.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const m = Number(match[2]) - 1;
    if (m >= 0 && m <= 11) {
      year = Number(match[1]);
      monthIndex = m;
    }
  }

  const start = new Date(Date.UTC(year, monthIndex, 1));
  const end = new Date(Date.UTC(year, monthIndex + 1, 1)); // exclusive
  return { start, end };
}

/** Escape user text so it can be used safely inside a RegExp. */
export function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
