import mongoose from "mongoose";

// Cache the connection across hot reloads (dev) and warm serverless invocations,
// so concurrent requests share one connection instead of opening many.
type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalWithMongoose = globalThis as typeof globalThis & {
  _mongooseCache?: MongooseCache;
};

const cache: MongooseCache =
  globalWithMongoose._mongooseCache ??
  (globalWithMongoose._mongooseCache = { conn: null, promise: null });

async function dbConnect(): Promise<void> {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add it to your .env file.");
  }

  if (!cache.promise) {
    cache.promise = mongoose.connect(uri, {
      bufferCommands: false,
      // Fail fast (default is 30 s) so an unreachable database gives a clear error
      // before the hosting platform's time limit cuts the request off.
      serverSelectionTimeoutMS: 10_000,
    });
  }

  try {
    cache.conn = await cache.promise;
  } catch (error) {
    // Reset so the next request retries instead of reusing a failed attempt.
    // Never exit the process: that would take the whole server down.
    cache.promise = null;
    console.error("Database connection failed:", error);
    throw error;
  }
}

export default dbConnect;
