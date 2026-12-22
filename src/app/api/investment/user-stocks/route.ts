// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import dbConnect from "@/lib/dbConnect";
import { getServerSession, User } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import mongoose from "mongoose";
import UserModel from "@/model/User";
import StockModel from "@/model/Stock";

export async function GET(req: Request) {
  try {
    await dbConnect();
    const session = await getServerSession(authOptions);
    const _user: User = session?.user;

    if (!session || !_user) {
      return new Response(
        JSON.stringify({ success: false, message: "Not authenticated" }),
        { status: 401 }
      );
    }

    const ownerId = new mongoose.Types.ObjectId(_user._id);

    // Check if user exists and is verified
    const user = await UserModel.findById({ _id: ownerId });
    if (!user?.isVerified) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "User does not exist or is not verified",
        }),
        { status: 400 }
      );
    }

    // Check if a stock document exists for the user
    const stockDocument = await StockModel.findOne({ user: ownerId });

    return new Response(
      JSON.stringify({
        success: true,
        message: "Stocks fetched successfully",
        data: stockDocument,
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error("Error creating or updating stock:", error);
    return new Response(
      JSON.stringify({
        success: false,
        message: "Error creating or updating stock",
      }),
      { status: 500 }
    );
  }
}