import mongoose, { Schema, Document } from "mongoose";
import { watchIndexes } from "@/lib/watchIndexes";

interface Stock extends Document {
  user: mongoose.Types.ObjectId;
  stocks: {
    symbol: string;
    price: number;
    volume: number;
  }[];
}

const StockSchema: Schema<Stock> = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true, // one stock list per user
    },

    stocks: [
      {
        symbol: {
          type: String,
          required: true,
        },
        price: {
          type: Number,
          required: true,
        },
        volume: {
          type: Number,
          required: true,
        },
      },
    ],
  },
  { timestamps: true }
);

function createStockModel() {
  const model = mongoose.model<Stock>("Stock", StockSchema);
  watchIndexes(model);
  return model;
}

const StockModel =
  (mongoose.models.Stock as mongoose.Model<Stock>) || createStockModel();

export default StockModel;
