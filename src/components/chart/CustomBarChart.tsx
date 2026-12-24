"use client";
import { useMoney } from "@/context/CurrencyContext";

import React, { useState, useEffect } from "react";
import { ChartSkeleton, EmptyState } from "@/components/layout/Page";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";

interface BarChartProps {
  range: string;
}

interface ChartData {
  name: string;
  expenses: number;
  savings: number;
}

// Custom tooltip component to display detailed information
const CustomTooltip = ({ active, payload }: any) => {
  const money = useMoney();
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip rounded-md border bg-popover p-2 text-sm text-popover-foreground shadow-md">
        <p className="font-semibold">{payload[0].payload.name}</p>
        <p className="text-blue-400">Expenses: {money(payload[0].payload.expenses)}</p>
        <p className="text-green-500">Savings: {money(payload[0].payload.savings)}</p>
      </div>
    );
  }
  return null;
};

const CustomBarChart: React.FC<BarChartProps> = ({ range }) => {
  const money = useMoney();
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Ignore a slow answer for a range that is no longer selected.
    let current = true;
    setLoading(true);
    axios
      .get<any>(`/api/dashboard-data/barChart-data?range=${encodeURIComponent(range)}`)
      .then((response) => {
        if (current && response.data.success) setChartData(response.data.data ?? []);
      })
      .catch((error) => {
        const axiosError = error as AxiosError<ApiResponse>;
        console.error(axiosError.response?.data.message ?? "Error while fetching chart data");
        if (current) setChartData([]);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [range]);

  if (loading) return <ChartSkeleton />;

  if (!chartData.some((row) => Number(row.expenses) !== 0 || Number(row.savings) !== 0)) {
    return (
      <EmptyState
        className="min-h-[300px]"
        title="Nothing to compare yet"
        description="Add your monthly salary on My Profile and record some expenses to see what you save each month."
        actionLabel="Add your salary"
        actionHref="/my-profile"
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" minHeight={300}>
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <YAxis
          tickFormatter={(v) => money(Number(v)).replace(/\.00$/, "")}
          width={80}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          stroke="hsl(var(--border))"
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
        <Legend />
        <Bar dataKey="expenses" name="Expenses" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        <Bar dataKey="savings" name="Savings" fill="#22c55e" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
};

export default CustomBarChart;
