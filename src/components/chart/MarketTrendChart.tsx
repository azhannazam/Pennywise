import React, { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Panel } from "../layout/Page";

type StockItem = {
  ticker: string;
  price: string;
  volume: string;
  change_amount?: string;
  change_percentage?: string;
  details?: Record<string, string | undefined>;
};

type StockData = {
  topGainers: StockItem[];
  topLosers: StockItem[];
  mostActive: StockItem[];
};

type StockCategory = keyof StockData;

type Row = { name: string; change: number; price: number; volume: number };

// The chart shows the ten biggest moves; the table further down lists them all.
const CHART_ROWS = 10;

const processData = (data: StockItem[] | undefined): Row[] =>
  (data ?? [])
    .map((item) => ({
      name: item.ticker,
      change: parseFloat(item.change_percentage ?? ""),
      price: parseFloat(item.price),
      volume: parseInt(item.volume, 10),
    }))
    .filter((row) => Number.isFinite(row.change))
    .slice(0, CHART_ROWS);

const formatVolume = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return `${value}`;
};

const formatChange = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: any }) => {
  if (!active || !payload?.length) return null;
  const { name, change, price, volume } = payload[0].payload as Row;
  return (
    <div className="rounded-md border bg-popover p-2 text-sm text-popover-foreground shadow-md">
      <p className="font-semibold">{name}</p>
      <p className={change >= 0 ? "text-green-500" : "text-red-500"}>Change: {formatChange(change)}</p>
      <p>Price: ${price}</p>
      <p>Volume: {formatVolume(volume)}</p>
    </div>
  );
};

// One bar per stock; its length is today's % change.
const MarketBarChart: React.FC<{ data: Row[] }> = ({ data }) => {
  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">No market data to show.</p>;
  }
  // Bars always start at 0, with room past the longest bar for its label.
  // ("right" puts a loss's label at the left end of its bar: recharts flips it.)
  const low = Math.min(0, ...data.map((r) => r.change)) * 1.25;
  const high = Math.max(0, ...data.map((r) => r.change)) * 1.25;
  // Round the ends to a whole 1, 2 or 5 step so the ticks come out even.
  const raw = (high - low) / 4 || 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((v) => v >= raw) ?? raw;
  const domain: [number, number] = [Math.floor(low / step) * step, Math.ceil(high / step) * step];
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 30 + 40)}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 48 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
        <XAxis
          type="number"
          domain={domain}
          tickFormatter={formatChange}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          stroke="hsl(var(--border))"
        />
        <YAxis
          type="category"
          dataKey="name"
          width={64}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          stroke="hsl(var(--border))"
        />
        <Tooltip content={CustomTooltip} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
        <Bar dataKey="change" radius={4} maxBarSize={18}>
          {data.map((row) => (
            <Cell key={row.name} fill={row.change >= 0 ? "#22c55e" : "#ef4444"} />
          ))}
          <LabelList
            dataKey="change"
            position="right"
            formatter={(v: any) => formatChange(Number(v))}
            style={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};

// Main component
const MarketTrendChart: React.FC<{ investmentData: StockData; notice?: React.ReactNode }> = ({
  investmentData,
  notice,
}) => {

  const [stockCategory, setStockCategory] = useState<StockCategory>("topGainers");

  // Ensure that the data is processed correctly based on the selected category
  const chartData = processData(investmentData[stockCategory]);
 

  return (
    <Panel
      className="h-full"
      title="Market trends"
      description="Today's biggest moves, in % change. The table below lists every stock."
      action={
        <Select
          value={stockCategory}
          onValueChange={(value) => setStockCategory(value as StockCategory)}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Stocks</SelectLabel>
              <SelectItem value="topGainers">Top gainers</SelectItem>
              <SelectItem value="topLosers">Top losers</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      }
    >
      {notice}
      <MarketBarChart data={chartData} />
    </Panel>
  );
};

export default MarketTrendChart;
