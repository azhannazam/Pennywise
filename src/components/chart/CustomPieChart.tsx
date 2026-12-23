"use client";
import { money } from "@/lib/utils";
import React, { useCallback, useEffect, useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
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
import { months } from "@/constants";
import { Panel } from "../layout/Page";
import { colorForCategory, sortByName } from "@/lib/chartColors";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";


const PieChartCom: React.FC<{ data: any[]; categoryNames: string[] }> = ({ data, categoryNames }) => {
  return (
    <ResponsiveContainer width="100%" minHeight={300}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
          outerRadius={80}
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={colorForCategory(entry.name, categoryNames)} />
          ))}
        </Pie>
        <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--popover-foreground))" }} />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
};

// categoryNames: all of the user's budget categories, so colours match the Budget page.
const CustomPieChart: React.FC<{ categoryNames?: string[] }> = ({ categoryNames = [] }) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(
    months[new Date().getMonth()]
  );
  const [data, setData] = useState<any[]>([]);
  const [totalExpense, setTotalExpense] = useState<number>(0);

  const fetchPieChartData = useCallback(async () => {
    try {
      const response = await axios.get<any>(
        `/api/dashboard-data/pieChart-data?time=${selectedMonth}`
      );
      if (response.data.success) {
        setTotalExpense(response.data.data?.totalExpense);
        setData(sortByName(response.data.data?.chartData));
      } else {
        console.log(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching dashboard data";
    }
  }, [selectedMonth]);

  useEffect(() => {
    fetchPieChartData();
  }, [fetchPieChartData]);

  return (
    <Panel
      className="h-full"
      title="Spending by category"
      description={`${selectedMonth}: ${money(totalExpense)} in total`}
      action={
        <Select onValueChange={(value) => setSelectedMonth(value)}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Select a month" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Month</SelectLabel>
              {months?.map((month: string, index: number) => (
                <SelectItem key={index} value={month}>
                  {month}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      }
    >
      <PieChartCom data={data} categoryNames={categoryNames} />
    </Panel>
  );
};

export default CustomPieChart;
