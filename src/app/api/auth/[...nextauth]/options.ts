import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";


const generateRandomPassword = (length: number): string => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

const generateRandomCode = (length: number): string => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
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
        await dbConnect();
        try {
          const user = await UserModel.findOne({
            $or: [
              { email: credentials.identifier },
              { username: credentials.identifier },
            ],
          });

          if (!user) {
            throw new Error("No user found with this email or username");
          }

          if (!user.isVerified) {
            throw new Error("Please verify your account before logging in");
          }

          const isPasswordCorrect = await bcrypt.compare(
            credentials.password,
            user.password
          );

          if (isPasswordCorrect) {
            return user;
          } else {
            throw new Error("Incorrect password");
          }
        } catch (err: any) {
          throw new Error(err);
        }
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



        if (!existingUser) {
          const randomPassword = generateRandomPassword(12);
          const hashedPassword = await bcrypt.hash(randomPassword, 10);
          const randomVerifyCode = generateRandomCode(8);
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