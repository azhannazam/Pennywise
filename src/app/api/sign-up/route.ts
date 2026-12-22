// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { badJson, json, readJson } from "@/lib/apiAuth";
import { sendVerificationEmail } from "@/helpers/sendVerificationEmail";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { signUpSchema } from "@/schemas/signUpSchema";
import { emailFilter } from "@/lib/email";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const CODE_LIFETIME_MS = 60 * 60 * 1000; // 1 hour

export async function POST(request: Request) {
  try {
    await dbConnect();

    const body = await readJson(request);
    if (!body) return badJson();
    const parsed = signUpSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        {
          success: false,
          message: parsed.error.issues[0]?.message ?? "Invalid sign-up details",
        },
        400
      );
    }
    const { username, fullName, password } = parsed.data;
    // Store emails in lower case so the same address can't be registered twice.
    const email = parsed.data.email.trim().toLowerCase();
    const now = new Date();

    // Username held by someone else?
    const byUsername = await UserModel.findOne({ username });
    if (byUsername && byUsername.email.toLowerCase() !== email) {
      const abandoned = !byUsername.isVerified && byUsername.verifyCodeExpiry < now;
      if (!abandoned) {
        return json({ success: false, message: "Username is already taken" }, 400);
      }
      // An unfinished sign-up whose code expired: free the username.
      await UserModel.deleteOne({ _id: byUsername._id, isVerified: false });
    }

    // Older accounts may have a mixed-case email: match it too.
    const byEmail = await UserModel.findOne(emailFilter(email));
    if (byEmail?.isVerified) {
      return json(
        { success: false, message: "User already exists with this email" },
        400
      );
    }
    if (byEmail && byEmail.verifyCodeExpiry > now) {
      // A sign-up for this email is waiting for its code. Don't let a second sign-up
      // replace its password: the real owner would then verify an account with a
      // password someone else chose. It can be redone once the code expires.
      const minutes = Math.max(
        1,
        Math.ceil((byEmail.verifyCodeExpiry.getTime() - now.getTime()) / 60000)
      );
      return json(
        {
          success: false,
          message: `A sign-up for this email is waiting for verification. Enter the code we emailed, or sign up again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        },
        400
      );
    }

    // Cryptographically random 7-digit code (the verify page has 7 boxes).
    const verifyCode = crypto.randomInt(1000000, 10000000).toString();
    const verifyCodeExpiry = new Date(now.getTime() + CODE_LIFETIME_MS);
    const hashedPassword = await bcrypt.hash(password, 10);

    let pendingId;
    if (byEmail) {
      // Unverified account whose code expired: start the sign-up again. The update only
      // applies while the code is still expired, so when several sign-ups race, exactly
      // one wins and the others are told so (instead of all being told "sent").
      const restarted = await UserModel.findOneAndUpdate(
        { _id: byEmail._id, isVerified: false, verifyCodeExpiry: { $lte: now } },
        {
          $set: {
            email,
            username,
            fullName,
            password: hashedPassword,
            verifyCode,
            verifyCodeExpiry,
            verifyAttempts: 0,
          },
        },
        { returnDocument: "after", runValidators: true }
      );
      if (!restarted) {
        return json(
          {
            success: false,
            message:
              "A sign-up for this email was just started. Check your email for the code.",
          },
          400
        );
      }
      pendingId = restarted._id;
    } else {
      const created = await UserModel.create({
        username,
        email,
        fullName,
        password: hashedPassword,
        verifyCode,
        verifyCodeExpiry,
        isVerified: false,
      });
      pendingId = created._id;
    }

    const emailResponse = await sendVerificationEmail(email, username, verifyCode);
    if (!emailResponse.success) {
      // No code reached the user: expire this pending sign-up straight away, so they
      // can simply try again (instead of waiting for a code they never got).
      // Only this request's own sign-up (same record and code) is expired.
      await UserModel.updateOne(
        { _id: pendingId, verifyCode, isVerified: false },
        { $set: { verifyCodeExpiry: new Date(0) } }
      ).catch(() => {});
      return json(
        {
          success: false,
          message: "We couldn't send the verification email. Please try again.",
        },
        500
      );
    }

    return json(
      {
        success: true,
        message: "User registered successfully. Please verify your account.",
      },
      201
    );
  } catch (error: any) {
    if (error?.code === 11000) {
      // Two sign-ups raced for the same username or email.
      return json(
        { success: false, message: "Username or email is already taken" },
        400
      );
    }
    console.error("Error registering user:", error);
    return json({ success: false, message: "Error registering user" }, 500);
  }
}
