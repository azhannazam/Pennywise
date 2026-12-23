// Always run per request: these routes read the user session or live data.
export const dynamic = "force-dynamic";

import { json, requireUser } from "@/lib/apiAuth";
import { unstable_cache } from "next/cache";

// YOUR_API_KEY is the old name, kept so existing .env files keep working.
const ALPHA_VANTAGE_API_KEY =
  process.env.ALPHAVANTAGE_API_KEY || process.env.YOUR_API_KEY;

type Ticker = {
  ticker: string;
  price: string;
  change_amount: string;
  change_percentage: string;
  volume: string;
};

type MarketTrends = {
  topGainers: Ticker[];
  topLosers: Ticker[];
  mostActive: Ticker[];
  updatedAt: string;
};

// The Alpha Vantage free plan allows 25 requests per day. The old code made one
// request for the list plus one per ticker (about 60 per page view), so the limit
// was hit immediately. Now it is ONE request, cached on the server for 6 hours.
// A failed or rate-limited answer throws, and thrown results are not cached.
const getMarketTrends = unstable_cache(
  async (): Promise<MarketTrends> => {
    if (!ALPHA_VANTAGE_API_KEY) throw new Error("ALPHAVANTAGE_API_KEY is not set");

    const url = `https://www.alphavantage.co/query?function=TOP_GAINERS_LOSERS&apikey=${ALPHA_VANTAGE_API_KEY}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Alpha Vantage HTTP ${res.status}`);
    const data = await res.json();

    if (!Array.isArray(data?.top_gainers) || data.top_gainers.length === 0) {
      // Rate-limit and error answers come back as { Information | Note | Error Message }.
      throw new Error(
        data?.Information || data?.Note || data?.["Error Message"] || "No market data"
      );
    }

    const pick = (items: Ticker[] = []) =>
      items.slice(0, 20).map((i) => ({
        ticker: i.ticker,
        price: i.price,
        change_amount: i.change_amount,
        change_percentage: i.change_percentage,
        volume: i.volume,
      }));

    return {
      topGainers: pick(data.top_gainers),
      topLosers: pick(data.top_losers),
      mostActive: pick(data.most_actively_traded),
      updatedAt: data.last_updated || new Date().toISOString(),
    };
  },
  ["alpha-vantage-market-trends"],
  { revalidate: 6 * 60 * 60 }
);

// GET /api/investment/market-trends
// On failure it returns success:false; the page then shows labelled sample data.
export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const data = await getMarketTrends();
    return json({ success: true, message: "Market trends fetched successfully", data });
  } catch (error) {
    console.error("Error fetching market trends:", error);
    return json(
      {
        success: false,
        message:
          "Live market data is unavailable right now (the free API limit may be reached). Showing sample data.",
      },
      503
    );
  }
}
