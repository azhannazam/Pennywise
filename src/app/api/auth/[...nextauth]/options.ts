import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import mongoose from "mongoose";
import { emailFilter } from "@/lib/email";


// Random values use crypto, not Math.random (which is predictable).
const generateRandomPassword = (): string => crypto.randomBytes(24).toString("base64url");
const generateRandomCode = (): string => crypto.randomInt(1000000, 10000000).toString();

// Brute-force protection: after MAX_FAILED_LOGINS wrong passwords the account is
// locked for LOCK_MINUTES. Counts are updated atomically, so parallel guesses count too.
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
// One message for every failure (unknown user, wrong password, locked account), so
// the sign-in form can't be used to find out which accounts exist or are locked.
const INVALID_LOGIN = `Incorrect email/username or password. After ${MAX_FAILED_LOGINS} wrong tries, sign-in for that account is paused for ${LOCK_MINUTES} minutes.`;

let dummyHash: string | undefined;
// Compare against a dummy hash when no real compare happens (unknown user, locked
// account), so the response time doesn't give anything away either.
const dummyCompare = async (password: string) => {
  dummyHash ??= await bcrypt.hash("pennywise-dummy-password", 10);
  await bcrypt.compare(password, dummyHash);
};

// "$not" also matches documents where the field is missing: accounts created before
// these fields existed have neither, and must count as "0 failures, not locked".
const notLocked = (now: Date) => ({ lockUntil: { $not: { $gt: now } } });
const underLimit = { failedLogins: { $not: { $gte: MAX_FAILED_LOGINS } } };

/**
 * Reserves one login attempt atomically, before the password is compared, so a burst
 * of parallel guesses can't all be checked before the account locks.
 * Returns false when the account is locked.
 */
const reserveLoginAttempt = async (userId: mongoose.Types.ObjectId): Promise<boolean> => {
  const now = new Date();
  const reserved = await UserModel.findOneAndUpdate(
    { _id: userId, ...underLimit, ...notLocked(now) },
    // Pipeline update so a missing, null or corrupted counter counts as 0
    // ($inc fails on null or non-numbers).
    [{ $set: { failedLogins: { $add: [{ $convert: { input: "$failedLogins", to: "double", onError: 0, onNull: 0 } }, 1] } } }],
    { returnDocument: "after", updatePipeline: true }
  );
  if (reserved) return true;
  // Out of attempts: start the lock if it isn't running yet.
  await UserModel.updateOne(
    { _id: userId, ...notLocked(now) },
    {
      $set: {
        failedLogins: 0,
        lockUntil: new Date(now.getTime() + LOCK_MINUTES * 60 * 1000),
      },
    }
  );
  return false;
};

// Builds a valid, unused username from a Google email (e.g. "john.doe@x" -> "johndoe",
// or "johndoe4821" if taken). The old code used the raw email prefix, which could
// contain invalid characters or clash with an existing user and break the login.
const uniqueUsernameFromEmail = async (email: string): Promise<string> => {
  let base = email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "").slice(0, 14);
  if (base.length < 2) base = "user";
  let candidate = base;
  for (let i = 0; i < 10 && (await UserModel.exists({ username: candidate })); i++) {
    candidate = `${base}${Math.floor(1000 + Math.random() * 9000)}`;
  }
  return candidate;
};

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: "credentials",
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials: any): Promise<any> {
        // Only accept plain strings: an object like {"$ne": null} must never reach the query.
        const identifier =
          typeof credentials?.identifier === "string" ? credentials.identifier.trim() : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";
        if (!identifier || !password) throw new Error(INVALID_LOGIN);

        // Expected outcomes are thrown as SignInError; anything else is an internal error
        // whose text (it can contain database addresses) must never reach the page.
        class SignInError extends Error {}
        let user;
        try {
          await dbConnect();
          user = await UserModel.findOne({
            $or: [emailFilter(identifier), { username: identifier }],
          });

          if (!user) {
            await dummyCompare(password);
            throw new SignInError(INVALID_LOGIN);
          }

          if (!(await reserveLoginAttempt(user._id as mongoose.Types.ObjectId))) {
            await dummyCompare(password);
            throw new SignInError(INVALID_LOGIN);
          }

          const isPasswordCorrect = user.password
            ? await bcrypt.compare(password, user.password)
            : false;
          if (!isPasswordCorrect) {
            throw new SignInError(INVALID_LOGIN);
          }

          // Right password: clear the counter and any finished lock.
          await UserModel.updateOne(
            { _id: user._id },
            { $set: { failedLogins: 0 }, $unset: { lockUntil: 1 } }
          );
        } catch (err) {
          if (err instanceof SignInError) throw err;
          console.error("Sign-in error:", err);
          throw new Error("Sign-in is unavailable right now. Please try again later.");
        }

        // Checked after the password, so only the account owner learns this.
        if (!user.isVerified) {
          throw new Error("Please verify your account before logging in");
        }

        return user;
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      // Only trust Google accounts whose email Google has verified: sign-in links
      // (and may verify) the Pennywise account with that email.
      if (account?.provider === "google") {
        return (profile as { email_verified?: boolean } | undefined)?.email_verified === true;
      }
      return true;
    },
    async jwt({ token, user, account, profile, trigger, session }) {
      // Profile page calls update() after a username change. Re-read the name from
      // the database instead of trusting whatever the browser sent.
      if (trigger === "update" && token._id) {
        await dbConnect();
        const fresh = await UserModel.findById(token._id).select("username");
        if (fresh) token.username = fresh.username;
      }
     // console.log('JWT Callback:', { token, user, account, profile });
      if (user) {
        token._id = user._id?.toString();
        token.isVerified = user.isVerified;
        token.username = user.username;
      }
      if (account?.provider === "google" && profile) {
        await dbConnect();
        const googleEmail = (profile.email ?? "").toLowerCase();
        let existingUser = await UserModel.findOne(emailFilter(googleEmail));



        if (existingUser && !existingUser.isVerified) {
          // Google has confirmed this person owns the email. Someone else may have
          // started a sign-up with it (unverified), so verify the account for its real
          // owner and replace that password, which the owner never chose.
          existingUser.isVerified = true;
          existingUser.password = await bcrypt.hash(generateRandomPassword(), 10);
          existingUser.failedLogins = 0;
          existingUser.lockUntil = undefined;
          await existingUser.save();
        }

        if (!existingUser) {
          const randomPassword = generateRandomPassword();
          const hashedPassword = await bcrypt.hash(randomPassword, 10);
          const randomVerifyCode = generateRandomCode();
          const verifyCodeExpiry = new Date();
          verifyCodeExpiry.setHours(verifyCodeExpiry.getHours() + 24); 

          const newUser = new UserModel({
            fullName: profile.name,
            username: await uniqueUsernameFromEmail(profile.email ?? ""),
            email: googleEmail,
            password: hashedPassword,
            verifyCode: randomVerifyCode,
            verifyCodeExpiry: verifyCodeExpiry,
            isVerified: true,
          });

          existingUser = await newUser.save();
        }

        token._id = existingUser._id?.toString();
        token.isVerified = existingUser.isVerified;
        token.username = existingUser.username;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user._id = token._id;
        session.user.isVerified = token.isVerified;
        session.user.username = token.username;
      }
      return session;
    },
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/sign-in",
  },
};