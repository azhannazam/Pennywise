import React, { useCallback, useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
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
import { stockData } from "@/constants";
import { useToast } from "../ui/use-toast";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";
import { Panel } from "../layout/Page";

type StockItem = {
  ticker: string;
  price: string;
  volume: string;
  details: {
    Symbol?: string;
    AssetType?: string;
    Name?: string;
    Currency?: string;
    Country?: string;
    Sector?: string;
    Industry?: string;
    Address?: string;
    OfficialSite?: string;
  };
};

type StockData = {
  topGainers: StockItem[];
  topLosers: StockItem[];
  mostActive: StockItem[];
};

type StockCategory = keyof StockData;

// Process data for the chart
const processData = (
  data: StockItem[]
): { name: string; price: number; volume: number }[] => {
  return data?.map((item) => ({
    name: item.ticker,
    price: parseFloat(item.price),
    volume: parseInt(item.volume, 10),
  }));
};

// Custom Tooltip Component
const CustomTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: any;
  }) => {
    if (active && payload && payload.length) {
      const { name, price, volume } = payload[0].payload;
      return (
        <div className="custom-tooltip rounded-md border bg-popover p-2 text-sm text-popover-foreground shadow-md">
          <p className="label">Ticker: {name}</p>
          <p className="intro">Price: ${price}</p>
          <p className="desc">Volume: {volume}</p>
        </div>
      );
    }
  
    return null;
  };

  const formatYAxisTick = (value: any) => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return value;
  };


// Line chart component
const MarketLineChart: React.FC<{
  data: { name: string; price: number; volume: number }[];
}> = ({ data }) => {
  return (
    <ResponsiveContainer width="100%" minHeight={300}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        {/* Volume (millions) and price (dollars) differ hugely, so each has its own axis. */}
        <YAxis yAxisId="volume" tickFormatter={formatYAxisTick} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <YAxis yAxisId="price" orientation="right" tickFormatter={(v) => `$${v}`} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <Tooltip content={CustomTooltip} />
        <Legend />
        <Line
          yAxisId="price"
          type="monotone"
          dataKey="price"
          stroke="#3b82f6"
          strokeWidth={2}
          activeDot={{ r: 6 }}
        />
        <Line yAxisId="volume" type="monotone" dataKey="volume" stroke="#94a3b8" />
      </LineChart>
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
      description="Price and volume of today's biggest movers."
      action={
        <Select
          onValueChange={(value) => setStockCategory(value as StockCategory)}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Top gainers" />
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
      <MarketLineChart data={chartData} />
    </Panel>
  );
};

export default MarketTrendChart;
