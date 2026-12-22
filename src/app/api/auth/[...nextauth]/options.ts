import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import mongoose from "mongoose";


// Random values use crypto, not Math.random (which is predictable).
const generateRandomPassword = (): string => crypto.randomBytes(24).toString("base64url");
const generateRandomCode = (): string => crypto.randomInt(1000000, 10000000).toString();

// Brute-force protection: after MAX_FAILED_LOGINS wrong passwords the account is
// locked for LOCK_MINUTES. Counts are updated atomically, so parallel guesses count too.
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const INVALID_LOGIN = "Incorrect email/username or password";

let dummyHash: string | undefined;
// Compare against a dummy hash when the user doesn't exist, so the response time
// doesn't reveal which usernames are registered.
const dummyCompare = async (password: string) => {
  dummyHash ??= await bcrypt.hash("pennywise-dummy-password", 10);
  await bcrypt.compare(password, dummyHash);
};

/**
 * Reserves one login attempt atomically, before the password is compared, so a burst
 * of parallel guesses can't all be checked before the account locks.
 * Returns false when the account is locked.
 */
const reserveLoginAttempt = async (userId: mongoose.Types.ObjectId): Promise<boolean> => {
  const now = new Date();
  const reserved = await UserModel.findOneAndUpdate(
    {
      _id: userId,
      failedLogins: { $lt: MAX_FAILED_LOGINS },
      $or: [{ lockUntil: { $exists: false } }, { lockUntil: null }, { lockUntil: { $lte: now } }],
    },
    { $inc: { failedLogins: 1 } },
    { new: true }
  );
  if (reserved) return true;
  // Out of attempts: start the lock if it isn't running yet.
  await UserModel.updateOne(
    {
      _id: userId,
      $or: [{ lockUntil: { $exists: false } }, { lockUntil: null }, { lockUntil: { $lte: now } }],
    },
    {
      $set: {
        failedLogins: 0,
        lockUntil: new Date(now.getTime() + LOCK_MINUTES * 60 * 1000),
      },
    }
  );
  return false;
};

const lockedMessage = async (userId: mongoose.Types.ObjectId) => {
  const fresh = await UserModel.findById(userId).select("lockUntil");
  const ms = fresh?.lockUntil ? fresh.lockUntil.getTime() - Date.now() : 0;
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  return `Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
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

        await dbConnect();
        const user = await UserModel.findOne({
          $or: [{ email: identifier }, { username: identifier }],
        });

        // Same message for "no such user" and "wrong password", so the sign-in form
        // can't be used to find out which accounts exist.
        if (!user) {
          await dummyCompare(password);
          throw new Error(INVALID_LOGIN);
        }

        if (!(await reserveLoginAttempt(user._id as mongoose.Types.ObjectId))) {
          throw new Error(await lockedMessage(user._id as mongoose.Types.ObjectId));
        }

        const isPasswordCorrect = user.password
          ? await bcrypt.compare(password, user.password)
          : false;
        if (!isPasswordCorrect) {
          throw new Error(INVALID_LOGIN);
        }

        // Right password: clear the counter and any finished lock.
        await UserModel.updateOne(
          { _id: user._id },
          { $set: { failedLogins: 0 }, $unset: { lockUntil: 1 } }
        );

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
        let existingUser = await UserModel.findOne({ email: profile.email });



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
            email: profile.email,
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