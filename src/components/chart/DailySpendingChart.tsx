'use client'

import { ApiResponse } from '@/types/ApiResponse';
import axios, { AxiosError } from 'axios';
import React, { useCallback, useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { money } from '@/lib/utils';


interface DailySpendingChartProps {
  range : string
}

const DailySpendingChart: React.FC<DailySpendingChartProps> = ({ range }) => {
  const [chartData, setChartData] = useState([]);

  const fetchLineChartData = useCallback(async () => {
    try {
      const response = await axios.get<any>(`/api/dashboard-data/lineChart-data?range=${range}`);
      if (response.data.success) {
        setChartData(response.data.data);
      } else {
        console.log(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching user details";
    }
  }, [range]);
  
  useEffect(() => {
    fetchLineChartData()
  }, [fetchLineChartData]);

  return (
    <ResponsiveContainer width="100%" minHeight={300}>
      {/* Bars show each period's exact total; a smoothed line overshot the real values. */}
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <YAxis tickFormatter={(v) => money(Number(v)).replace(/\.00$/, "")} width={64} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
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
