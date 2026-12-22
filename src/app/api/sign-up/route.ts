// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";
import { badJson, readJson } from "@/lib/apiAuth";

import { sendVerificationEmail } from "@/helpers/sendVerificationEmail";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import bcrypt from "bcryptjs";
import { signUpSchema } from "@/schemas/signUpSchema";

export async function POST(request: Request) {
    await dbConnect();
    try {
      const body = await readJson(request);
      if (!body) return badJson();
      const parsed = signUpSchema.safeParse(body);
      if (!parsed.success) {
        return new Response(
          JSON.stringify({
            success: false,
            message: parsed.error.issues[0]?.message ?? "Invalid sign-up details",
          }),
          { status: 400 }
        );
      }
      const { username, fullName, email, password } = parsed.data;
  
      const existingVerifiedUserByUsername = await UserModel.findOne({
        username,
        isVerified: true,
      });
  
      if (existingVerifiedUserByUsername) {
        return new Response(
          JSON.stringify({
            success: false,
            message: "Username is already taken",
          }),
          { status: 400 }
        );
      }
  
      const existingUserByEmail = await UserModel.findOne({ email });
      let verifyCode = Math.floor(1000000 + Math.random() * 9000000).toString();
  
      if (existingUserByEmail) {
        if (existingUserByEmail.isVerified) {
          return new Response(
            JSON.stringify({
              success: false,
              message: "User already exists with this email",
            }),
            { status: 400 }
          );
        } else {
          const hashedPassword = await bcrypt.hash(password, 10);
          existingUserByEmail.password = hashedPassword;
          existingUserByEmail.verifyCode = verifyCode;
          existingUserByEmail.verifyCodeExpiry = new Date(Date.now() + 3600000);
          await existingUserByEmail.save();
        }
      } else {
        const hashedPassword = await bcrypt.hash(password, 10);
        const expiryDate = new Date();
        expiryDate.setHours(expiryDate.getHours() + 1);
  
        const newUser = new UserModel({
          username,
          email,
          fullName,
          password: hashedPassword,
          verifyCode,
          verifyCodeExpiry: expiryDate,
          isVerified: false,
        });
  
        await newUser.save();
      }
  
      const emailResponse = await sendVerificationEmail(email, username, verifyCode);
  
      if (!emailResponse.success) {
        return new Response(
          JSON.stringify({
            success: false,
            message: emailResponse.message,
          }),
          { status: 500 }
        );
      }
  
      return new Response(
        JSON.stringify({
          success: true,
          message: "User registered successfully. Please verify your account.",
        }),
        { status: 201 }
      );
    } catch (error) {
      console.error("Error registering user:", error);
      return new Response(
        JSON.stringify({
          success: false,
          message: "Error registering user",
        }),
        { status: 500 }
      );
    }
  }