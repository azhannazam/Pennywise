import mongoose, { Schema, Document } from "mongoose";
import { watchIndexes } from "@/lib/watchIndexes";

interface Category {
  name: string;
  limit: number;
  spent: number;
  notified: string[];
}

interface Budget extends Document {
  user: mongoose.Types.ObjectId;
  month: string;
  year: number;
  categories: Category[];
}

const BudgetSchema: Schema<Budget> = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      // One budget document per user (stops parallel requests creating duplicates).
      unique: true,
    },
    month: {
      type: String,
      required: true,
    },
    year: {
      type: Number,
      required: true,
    },
    
    categories: [
      {
        name: {
          type: String,
          required: true,
        },
        limit: {
          type: Number,
          required: true,
        },
        spent: {
          type: Number,
          default: 0,
        },
        // "YYYY-MM:limit" pairs already notified (see notifyIfOverLimit).
        notified: {
          type: [String],
          default: [],
        },
      },
    ],
  },
  { timestamps: true }
);


function createBudgetModel() {
  const model = mongoose.model<Budget>("Budget", BudgetSchema);
  watchIndexes(model);
  return model;
}

const BudgetModel =
  (mongoose.models.Budget as mongoose.Model<Budget>) || createBudgetModel();

export default BudgetModel;
