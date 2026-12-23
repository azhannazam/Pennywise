"use client";
import { money } from "@/lib/utils";

import React, { useCallback, useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";

interface CustomCardProps {
  title: string;
  amount: number;
  description: string;
}

const CustomCard: React.FC<CustomCardProps> = ({
  title,
  amount,
  description,
}) => {
  const [expenseAmount, setExpenseAmount] = useState<number | null>(amount);
  const [selectedTime, setSelectedTime] = useState<string | null>( "last 30 days");

  const fetchData = useCallback(
    async (timeFilter: string) => {
      try {
        const response = await axios.get<any>(
          `/api/dashboard-data/dashboard-inside?title=${title}&time=${timeFilter}`
        );
        if (response.data.success) {
          setExpenseAmount(response.data.data);
        } else {
          console.log(response.data.message);
        }
      } catch (error) {
        const axiosError = error as AxiosError<ApiResponse>;
        let errorMessage =
          axiosError.response?.data.message ??
          "Error while fetching user details";
      }
    },
    [title]
  );

  useEffect(() => {
    if (selectedTime) {
      fetchData(selectedTime);
    }
  }, [selectedTime, fetchData]);

  return (
    <Card className="flex h-full w-full flex-col justify-between">
      <CardHeader className="space-y-1.5 p-4 pb-2 sm:p-5 sm:pb-2">
        <CardDescription>{description} {selectedTime}</CardDescription>
        <CardTitle className="text-2xl sm:text-3xl">
          {expenseAmount !== null
            ? title === "Items"
              ? `${expenseAmount}`
              : money(Number(expenseAmount))
            : "0"}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-3 p-4 pt-2 sm:p-5 sm:pt-2">
        <span className="text-sm text-muted-foreground">{title}</span>
        <Select onValueChange={(value) => setSelectedTime(value)}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Change period" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Select Time</SelectLabel>
              {title === "Savings" ? "" : <SelectItem value="last 7 days">Last 7 days</SelectItem>}
              <SelectItem value="last 30 days">Last 30 days</SelectItem>
              <SelectItem value="last month">Last month</SelectItem>
              <SelectItem value="last 6 months">Last 6 months</SelectItem>
              <SelectItem value="last year">Last year</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  );
};

export default CustomCard;


/*
Saving money for this moth

Total Expense 

Latest Total Budget
 */
