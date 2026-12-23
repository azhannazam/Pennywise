import mongoose from "mongoose";

/**
 * Mongoose builds indexes in the background and, if one fails, says nothing.
 * That hides real problems: e.g. the "one budget per user" unique index can't be
 * built while old duplicate documents exist. Log it loudly instead.
 */
export function watchIndexes(model: mongoose.Model<any>) {
  model.on("index", (err?: Error) => {
    if (!err) return;
    console.error(
      `[${model.modelName}] could not build database indexes: ${err.message}\n` +
        "If this mentions a duplicate key, run: npm run db:fix-duplicates"
    );
  });
}
