"use client";
import { money } from "@/lib/utils";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Panel, tableStyles } from "./layout/Page";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";
import { useRouter } from "next/navigation";

const LatestExpenseTable = () => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const router = useRouter();

  const fetchUserExpenses = useCallback(async () => {
    try {
      const response = await axios.get<any>("/api/expense/get-expenses", {
        params: {
          page: 1,
          limit: 5,
        },
      });

      if (response.data.success) {
        setExpenses(response.data.data);
      } else {
        console.log(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching expenses details";
    }
  }, []);

  useEffect(() => {
    fetchUserExpenses();
  }, [fetchUserExpenses]);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);

    // Extract day, month, and year
    const day = date.getUTCDate();
    const month = date.getUTCMonth() + 1; // Months are zero-based
    const year = date.getUTCFullYear();

    // Return the formatted date as '10/9/2024' (day/month/year)
    return `${day}/${month}/${year}`;
  };

  const handleSeeAll = (route:string) => {
    router.push(route);
  }

  return (
    <Panel
      title="Recent expenses"
      action={
        <Button variant="outline" size="sm" onClick={() => handleSeeAll("/my-expenses")}>
          See all
        </Button>
      }
    >
      <div className={tableStyles.wrapper}>
        <table className={tableStyles.table}>
          <thead className={tableStyles.head}>
            <tr>
              <th scope="col" className={tableStyles.th}>Date</th>
              <th scope="col" className={tableStyles.th}>Category</th>
              <th scope="col" className={`${tableStyles.th} hidden sm:table-cell`}>Description</th>
              <th scope="col" className={tableStyles.th}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {expenses.length > 0 ? (
              expenses.map((expense, index) => (
                <tr key={expense._id ?? index} className={tableStyles.row}>
                  <td className={tableStyles.td}>{formatDate(expense.date)}</td>
                  <td className={tableStyles.td}>{expense.category}</td>
                  <td className={`${tableStyles.td} hidden max-w-[220px] truncate sm:table-cell`}>{expense.description}</td>
                  <td className={tableStyles.td}>{money(Number(expense.amount || 0))}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className={tableStyles.empty}>
                  No expenses yet. Add one on the My Expenses page.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
};

export default LatestExpenseTable;
