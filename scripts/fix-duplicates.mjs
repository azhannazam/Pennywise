// One-off repair for databases created before "one budget / one stock list per user".
//
// Older versions could save several budget (or stock) documents for the same user.
// That blocks the unique index the app now relies on. This script merges each user's
// documents into their oldest one, deletes the extras, then builds the indexes.
//
// Nothing is lost: every category and every stock row is kept. Categories with
// exactly the same name are merged (the oldest one's limit wins).
//
//   npm run db:fix-duplicates              -> apply
//   npm run db:fix-duplicates -- --dry-run -> only show what would change

import "dotenv/config";
import { MongoClient } from "mongodb";

const dryRun = process.argv.includes("--dry-run");
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set. Add it to your .env file.");
  process.exit(1);
}

const client = new MongoClient(uri);

async function mergeCollection(db, name, arrayField, keyOf) {
  const col = db.collection(name);
  const groups = await col
    .aggregate([
      { $sort: { createdAt: 1, _id: 1 } },
      { $group: { _id: "$user", ids: { $push: "$_id" }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
    ])
    .toArray();

  console.log(`${name}: ${groups.length} user(s) with duplicate documents`);

  for (const g of groups) {
    const docs = await col
      .find({ _id: { $in: g.ids } })
      .sort({ createdAt: 1, _id: 1 })
      .toArray();
    const [keep, ...extra] = docs;

    const merged = [];
    const seen = new Set();
    for (const doc of docs) {
      for (const item of doc[arrayField] ?? []) {
        const key = keyOf(item);
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(item);
      }
    }

    console.log(
      `  user ${g._id}: keep ${keep._id}, merge ${extra.length} doc(s), ` +
        `${merged.length} ${arrayField} in total`
    );
    if (name === "budgets") {
      const lower = new Map();
      for (const c of merged) {
        const k = String(c.name).toLowerCase();
        if (lower.has(k) && lower.get(k) !== c.name) {
          console.log(`    note: "${lower.get(k)}" and "${c.name}" differ only in case; both kept`);
        }
        lower.set(k, c.name);
      }
    }

    if (!dryRun) {
      await col.updateOne({ _id: keep._id }, { $set: { [arrayField]: merged } });
      await col.deleteMany({ _id: { $in: extra.map((d) => d._id) } });
    }
  }

  if (!dryRun) {
    await col.createIndex({ user: 1 }, { unique: true });
    console.log(`${name}: unique index on "user" is in place`);
  }
}

try {
  await client.connect();
  const db = client.db(); // the database named in MONGODB_URI
  if (dryRun) console.log("Dry run: nothing will be changed.\n");

  await mergeCollection(db, "budgets", "categories", (c) => `name:${c.name}`);
  let noId = 0; // rows without an _id are always kept
  await mergeCollection(db, "stocks", "stocks", (s) =>
    s._id ? `id:${s._id}` : `noid:${noId++}`
  );

  console.log(dryRun ? "\nDry run finished." : "\nDone.");
} catch (err) {
  console.error("Failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
