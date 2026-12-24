"use client";
import { cn, money } from "@/lib/utils";

import React, { useCallback, useEffect, useState } from "react";
import { Card, CardDescription, CardHeader, CardTitle } from "./ui/card";
import axios from "axios";

interface CustomCardProps {
  // Which figure to fetch: "Expenses", "Items" or "Savings".
  title: string;
  // Label shown above the figure.
  description: string;
  // Time range picked once for the whole dashboard, e.g. "last 30 days".
  period: string;
  className?: string;
}

const CustomCard: React.FC<CustomCardProps> = ({ title, description, period, className }) => {
  const [value, setValue] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const response = await axios.get<any>(
        `/api/dashboard-data/dashboard-inside?title=${title}&time=${encodeURIComponent(period)}`
      );
      if (response.data.success) {
        setValue(Number(response.data.data));
      }
    } catch {
      // Leave the last figure in place; the other cards still load.
    }
  }, [title, period]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <Card className={cn("flex h-full w-full flex-col justify-center", className)}>
      <CardHeader className="space-y-1 p-4 sm:p-5">
        <CardDescription>{description}</CardDescription>
        <CardTitle className="text-xl sm:text-3xl">
          {value === null ? "…" : title === "Items" ? `${value}` : money(value)}
        </CardTitle>
        <p className="text-xs text-muted-foreground first-letter:uppercase">{period}</p>
      </CardHeader>
    </Card>
  );
};

export default CustomCard;
