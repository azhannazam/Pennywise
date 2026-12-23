'use client'

import { ApiResponse } from '@/types/ApiResponse';
import axios, { AxiosError } from 'axios';
import React, { useCallback, useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';


interface LineChartProps {
  range : string
}

const CustomLineChart: React.FC<LineChartProps> = ({ range }) => {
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
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} stroke="hsl(var(--border))" />
        <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--popover-foreground))" }} />
        <Legend />
        <Line type="monotone" dataKey="expenses" stroke="#3b82f6" strokeWidth={2} activeDot={{ r: 8 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default CustomLineChart;
