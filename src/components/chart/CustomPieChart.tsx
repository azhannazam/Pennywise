"use client";
import { useMoney } from "@/context/CurrencyContext";
import React, { useEffect, useState } from "react";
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
import { EmptyState, Panel } from "../layout/Page";
import { colorForCategory, sortByName } from "@/lib/chartColors";
import axios from "axios";


const PieChartCom: React.FC<{ data: any[]; categoryNames: string[] }> = ({ data, categoryNames }) => {
  const money = useMoney();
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
        <Tooltip formatter={(value: any, name: any) => [money(Number(value)), name]} contentStyle={{ backgroundColor: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--popover-foreground))" }} />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
};

// categoryNames: all of the user's budget categories, so colours match the Budget page.
const CustomPieChart: React.FC<{ categoryNames?: string[] }> = ({ categoryNames = [] }) => {
  const money = useMoney();
  const [selectedMonth, setSelectedMonth] = useState<string>(
    months[new Date().getMonth()]
  );
  const [data, setData] = useState<any[]>([]);
  const [totalExpense, setTotalExpense] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Ignore a slow answer for a month that is no longer selected.
    let current = true;
    setLoading(true);
    axios
      .get<any>(`/api/dashboard-data/pieChart-data?time=${encodeURIComponent(selectedMonth)}`)
      .then((response) => {
        if (current && response.data.success) {
          setTotalExpense(response.data.data?.totalExpense ?? 0);
          setData(sortByName(response.data.data?.chartData ?? []));
        }
      })
      .catch(() => {
        if (current) {
          setTotalExpense(0);
          setData([]);
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [selectedMonth]);

  return (
    <Panel
      className="h-full"
      title="Spending by category"
      description={loading ? `${selectedMonth}: loading…` : `${selectedMonth}: ${money(totalExpense)} in total`}
      action={
        <Select value={selectedMonth} onValueChange={(value) => setSelectedMonth(value)}>
          <SelectTrigger className="w-[150px]" aria-label="Month">
            <SelectValue />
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
      {loading ? (
        <div className="flex h-[300px] items-center justify-center" role="status" aria-label="Loading chart">
          <div className="h-40 w-40 animate-pulse rounded-full bg-muted" />
        </div>
      ) : data.some((d) => Number(d.value) > 0) ? (
        <PieChartCom data={data} categoryNames={categoryNames} />
      ) : (
        <EmptyState
          className="min-h-[300px]"
          title={`No spending in ${selectedMonth}`}
          description="Expenses you add are grouped here by budget category."
          actionLabel="Add an expense"
          actionHref="/my-expenses"
        />
      )}
    </Panel>
  );
};

export default CustomPieChart;
