'use client'
import { useMoney } from "@/context/CurrencyContext";

import axios from 'axios';
import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ChartSkeleton, EmptyState } from '@/components/layout/Page';

interface DailySpendingChartProps {
  range: string;
}

type Point = { name: string; expenses: number };

const DailySpendingChart: React.FC<DailySpendingChartProps> = ({ range }) => {
  const money = useMoney();
  const [chartData, setChartData] = useState<Point[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Ignore a slow answer for a range that is no longer selected.
    let current = true;
    setLoading(true);
    axios
      .get<any>(`/api/dashboard-data/lineChart-data?range=${encodeURIComponent(range)}`)
      .then((response) => {
        if (current && response.data.success) setChartData(response.data.data ?? []);
      })
      .catch(() => {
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

  if (!chartData.some((point) => Number(point.expenses) > 0)) {
    return (
      <EmptyState
        className="min-h-[300px]"
        title="No spending in this period"
        description="Expenses you add will show here, one bar per day or month."
        actionLabel="Add an expense"
        actionHref="/my-expenses"
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" minHeight={300}>
      {/* Bars show each period's exact total; a smoothed line overshot the real values. */}
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <YAxis tickFormatter={(v) => money(Number(v)).replace(/\.00$/, "")} width={72} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <Tooltip
          formatter={(value: any) => [money(Number(value)), "Spent"]}
          cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
          contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--popover-foreground))" }}
        />
        <Bar dataKey="expenses" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default DailySpendingChart;
