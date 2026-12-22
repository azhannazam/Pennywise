// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import StockModel from "@/model/Stock";

// GET /api/investment/stock-news
// Last month's news for each stock the user saved, from Finnhub's free API.
export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const userStocks = await StockModel.findOne({ user: auth.userId });
    if (!userStocks || userStocks.stocks.length === 0) {
      return json({ success: false, message: "No stocks found for the user" }, 404);
    }

    if (!process.env.FINNHUB_API_KEY) {
      return json(
        { success: false, message: "FINNHUB_API_KEY is not set in the .env file." },
        503
      );
    }

    // From one month ago to today, as 'YYYY-MM-DD'.
    const toDate = new Date();
    const fromDate = new Date();
    fromDate.setMonth(toDate.getMonth() - 1);
    const from = fromDate.toISOString().split("T")[0];
    const to = toDate.toISOString().split("T")[0];

    // Unique symbols only, so a stock saved twice isn't fetched twice.
    const symbols = Array.from(
      new Set(userStocks.stocks.map((stock) => stock.symbol.toUpperCase()))
    );

    // allSettled: one bad symbol must not wipe out the news for all the others.
    const results = await Promise.allSettled(
      symbols.map((symbol) => fetchCompanyNews(symbol, from, to))
    );
    const newsResults = results.map((r) =>
      r.status === "fulfilled" && Array.isArray(r.value) ? r.value.slice(0, 20) : []
    );

    return json({
      success: true,
      message: "Company news fetched successfully",
      data: newsResults,
    });
  } catch (error) {
    console.error("Error fetching company news:", error);
    return json({ success: false, message: "Failed to fetch company news" }, 500);
  }
}

// Finnhub "company news" endpoint: https://finnhub.io/docs/api/company-news
// Called directly with fetch (the old finnhub-ts package bundled a vulnerable axios).
async function fetchCompanyNews(symbol: string, from: string, to: string): Promise<unknown> {
  const url = new URL("https://finnhub.io/api/v1/company-news");
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("from", from);
  url.searchParams.set("to", to);

  const res = await fetch(url, {
    // Key in a header rather than the URL, so it doesn't end up in logs.
    headers: { "X-Finnhub-Token": process.env.FINNHUB_API_KEY as string },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Finnhub news for ${symbol} failed: HTTP ${res.status}`);
  }
  return res.json();
}
