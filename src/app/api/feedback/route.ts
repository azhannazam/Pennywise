// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import dbConnect from "@/lib/dbConnect";
import { getServerSession, User } from "next-auth";
import mongoose from "mongoose";
import UserModel from "@/model/User";
import ExpenseModel from "@/model/Expense";
import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import SaveGoalModel from "@/model/SaveGoal";
import { GeminiError, generateText } from "@/lib/gemini";

export async function POST(req: Request) {
  await dbConnect();

  try {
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

    const monthlySalary = user.monthlySalary;

    // Retrieve user save goal details
    const saveGoal = await SaveGoalModel.findOne({ user: ownerId });

    // A savings goal is optional: feedback still works without one.
    const currentSave = saveGoal?.currentSave ?? 0;
    const goalAmount = saveGoal?.goalAmount ?? 0;

    // Extract budget details from req.body
    const { startDate, endDate } = await req.json();

    // Dates arrive as "YYYY-MM-DD". Expenses are stored at UTC midnight of their day,
    // so compare whole UTC days: [start day 00:00, day after end 00:00).
    const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
    const start = new Date(isDay(startDate) ? `${startDate}T00:00:00.000Z` : NaN);
    const end = new Date(isDay(endDate) ? `${endDate}T00:00:00.000Z` : NaN);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return new Response(
        JSON.stringify({ success: false, message: "Please pick a start and an end date" }),
        { status: 400 }
      );
    }
    if (end < start) {
        return new Response(
          JSON.stringify({
            success: false,
            message: "End date must be after start date",
          }),
          { status: 400 }
        );
      }

    // Aggregate expenses by category and sum amounts
    const expensesByCategory = await ExpenseModel.aggregate([
      {
        $match: {
          user: ownerId,
          date: {
            $gte: start,
            $lt: new Date(end.getTime() + 86400000),
          },
        },
      },
      {
        $group: {
          _id: "$category",
          totalAmount: { $sum: "$amount" },
        },
      },
    ]);

    // Create a prompt to generate personalized recommendations
    const prompt = `
        Here is the user's financial data:
        - Monthly Salary: ${monthlySalary}
        - Current Savings: ${currentSave}
        - Savings Goal: ${goalAmount || "not set"}
        - Expenses by Category: ${JSON.stringify(expensesByCategory)}

        Please provide personalized recommendations in a structured format with headings and bullet points. Break down the recommendations into the following categories:

        1. Income Overview
        2. Savings Potential
        3. Expense Analysis (by category)
        4. Recommendations
        5. Time to Goal Achievement

        Ensure the output is well-organized and formatted with proper headings and bullet points.
      `;

    const recommendations = await generateText(prompt);

    return new Response(
      JSON.stringify({
        success: true,
        message:
          "Expenses calculated and recommendations generated successfully",
        data: {
          expensesByCategory,
          monthlySalary,
          currentSave,
          goalAmount,
          recommendations,
        },
      }),
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof GeminiError) {
      return new Response(
        JSON.stringify({ success: false, message: error.message }),
        { status: 502 }
      );
    }
    console.error("Error calculating expenses:", error);
    return new Response(
      JSON.stringify({
        success: false,
        message: "Error calculating expenses",
      }),
      { status: 500 }
    );
  }
}