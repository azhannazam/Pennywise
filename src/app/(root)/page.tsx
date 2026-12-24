"use client";
import { useMoney } from "@/context/CurrencyContext";

import CustomBarChart from "@/components/chart/CustomBarChart";
import DailySpendingChart from "@/components/chart/DailySpendingChart";
import CustomPieChart from "@/components/chart/CustomPieChart";
import CustomCard from "@/components/CustomCard";
import LatestExpenseTable from "@/components/LatestExpenseTable";
import { PageHeader, Panel, tableStyles } from "@/components/layout/Page";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { ApiResponse } from "@/types/ApiResponse";
import axios, { AxiosError } from "axios";
import { User } from "next-auth";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { MdSavings } from "react-icons/md";

const Home = () => {
  const money = useMoney();
  const { data: session } = useSession();
  const user: User = session?.user;
  const [saveData, setSaveData] = useState<any>({});
  const [budgetCategories, setBudgetCategories] = useState<any>({});
  const [budgetsLoading, setBudgetsLoading] = useState<boolean>(true);
  // Saved goal (from the server) and the value typed in the dialog are kept apart,
  // so typing doesn't move the progress bar before the goal is saved.
  const [goalAmount, setGoalAmount] = useState<number>(0);
  const [goalInput, setGoalInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingRest, setLoadingReset] = useState<boolean>(false);
  const [goalDialogOpen, setGoalDialogOpen] = useState<boolean>(false);
  const [goalLoading, setGoalLoading] = useState<boolean>(true);
  const [range, setRange] = useState<string>("last 30 days");
  const [rangeBar, setRangeBar] = useState<string>("last 6 months");
  // One time range for the three figures at the top of the page.
  const [period, setPeriod] = useState<string>("last 30 days");
  const { toast } = useToast();
  const router = useRouter();

  const fetchSavingGoal = useCallback(async () => {
    try {
      const response = await axios.get<ApiResponse>("/api/save/get-goal");
      if (response.data.success) {
        const goal = response.data.data as { goalAmount?: number; currentSave?: number };
        setSaveData(goal);
        // Use the fresh response (the old code read stale state here).
        setGoalAmount(goal?.goalAmount ?? 0);
        setGoalInput(String(goal?.goalAmount ?? ""));
      }
    } catch (error) {
      // 404 = no goal yet; that's a normal state, nothing to show.
      const axiosError = error as AxiosError<ApiResponse>;
      if (axiosError.response?.status !== 404) {
        console.error(axiosError.response?.data.message ?? "Error fetching saving goal");
      }
    } finally {
      setGoalLoading(false);
    }
  }, []);

  const fetchUserBudgets = useCallback(async () => {
    try {
      const response = await axios.get<ApiResponse>("/api/budget/get-budget");
      if (response.data.success) {
        setBudgetCategories(response.data.data);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      if (axiosError.response?.status === 404) return; // no budget yet
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching user details";
      toast({ description: errorMessage });
    } finally {
      setBudgetsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (session) {
      fetchSavingGoal();
      fetchUserBudgets();
    }
  }, [session, fetchSavingGoal, fetchUserBudgets]);

  const handleGoalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setGoalInput(e.target.value);
  };

  const validGoalInput = () => {
    const value = Number(goalInput);
    if (!Number.isFinite(value) || value <= 0) {
      toast({ title: "Invalid amount", description: "Enter a goal greater than 0.", variant: "destructive" });
      return null;
    }
    return value;
  };

  const showError = (error: unknown, fallback: string) => {
    const axiosError = error as AxiosError<ApiResponse>;
    toast({
      title: "Failed",
      description: axiosError.response?.data.message ?? fallback,
      variant: "destructive",
    });
  };

  const handleSaveGoal = async () => {
    const value = validGoalInput();
    if (value === null) return;
    setLoading(true);

    try {
      const response = await axios.post<ApiResponse>("/api/save/create-goals", {
        goalAmount: value,
      });

      if (response.data.success) {
        toast({
          title: "Success",
          description: response.data.message,
          variant: "default",
        });
        fetchSavingGoal();
        setGoalDialogOpen(false);
      } else {
        toast({
          title: "Failed",
          description: response.data.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      showError(error, "Error while saving the goal");
    } finally {
      setLoading(false);
    }
  };

  const handleResetGoal = async () => {
    const value = validGoalInput();
    if (value === null) return;
    setLoadingReset(true);

    try {
      const response = await axios.put<ApiResponse>("/api/save/reset-goal", {
        goalAmount: value,
      });

      if (response.data.success) {
        toast({
          title: "Success",
          description: response.data.message,
          variant: "default",
        });
        fetchSavingGoal();
        setGoalDialogOpen(false);
      } else {
        toast({
          title: "Failed",
          description: response.data.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      showError(error, "Error while resetting the goal");
    } finally {
      setLoadingReset(false);
    }
  };

  const progressValue =
    goalAmount > 0
      ? Math.min(100, Math.max(0, ((saveData?.currentSave || 0) / goalAmount) * 100))
      : 0;


  const handleSeeAll = (route:string) => {
    router.push(route);
  }

  // The dropdown always shows the range the chart is using.
  const rangeSelect = (
    value: string,
    onChange: (value: string) => void,
    options: [string, string][]
  ) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-[150px]" aria-label="Time range">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Time range</SelectLabel>
          {options.map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );

  return (
    <div>
      <PageHeader
        title={`Hello, ${user?.username ?? ""}`}
        description="Here's an overview of your spending, savings and budgets."
        actions={
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-full sm:w-[170px]" aria-label="Time range for the figures below">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Time range</SelectLabel>
                <SelectItem value="last 30 days">Last 30 days</SelectItem>
                <SelectItem value="last month">Last month</SelectItem>
                <SelectItem value="last 6 months">Last 6 months</SelectItem>
                <SelectItem value="last year">Last year</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        }
      />
      {/* Two columns on a phone, four on a wide screen. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <CustomCard title="Expenses" description="Spent" period={period} />
        <CustomCard title="Savings" description="Saved" period={period} />
        <CustomCard title="Items" description="Expenses recorded" period={period} className="col-span-2 sm:col-span-1" />

        <Card id="savings-goal" className="col-span-2 flex h-full w-full scroll-mt-24 flex-col justify-between sm:col-span-1">
          <CardHeader className="space-y-2 p-4 pb-2 sm:p-5 sm:pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="text-sm">Savings goal</CardDescription>
              <Dialog open={goalDialogOpen} onOpenChange={setGoalDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    {goalAmount > 0 ? "Edit Goals" : "Create Goals"}
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-[calc(100%-2rem)] max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-xl">Saving Goals</DialogTitle>
                    <DialogDescription>
                      Set or update your saving goal. Click <b>reset</b> to create a new goal with the current date.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="goalAmount" className="text-right font-medium">
                        Goal Amount
                      </Label>
                      <Input
                        id="goalAmount"
                        placeholder="e.g. 1000"
                        className="col-span-3"
                        type="number"
                        value={goalInput}
                        onChange={handleGoalChange}
                      />
                    </div>
                  </div>
                  <DialogFooter className="gap-2">
                    {goalAmount > 0 && (
                      <Button 
                        onClick={handleResetGoal}
                        disabled={loadingRest}
                        variant="outline"
                        className="text-red-500 hover:bg-red-500/10 hover:text-red-500 border-red-500/40"
                      >
                        Reset
                      </Button>
                    )}
                    <Button
                      type="submit"
                      onClick={handleSaveGoal}
                      disabled={loading}
                    >
                      {loading ? (
                        <span className="flex items-center gap-2">
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          Saving...
                        </span>
                      ) : (
                        "Save changes"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <MdSavings className="w-5 h-5" />
              <span className="text-sm">Track your savings progress</span>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 p-4 pt-0 sm:p-5 sm:pt-0">
            {goalLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-2.5 w-full" />
              </div>
            ) : goalAmount > 0 ? (
              <>
                {/* Wraps onto two lines when long amounts (e.g. "RM 10,000.00") don't fit side by side. */}
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm text-muted-foreground">Current</span>
                    <span className="text-lg font-semibold text-green-500 xl:text-base">{money(saveData?.currentSave || 0)}</span>
                  </div>
                  <div className="ml-auto flex min-w-0 flex-col items-end">
                    <span className="text-sm text-muted-foreground">Goal</span>
                    <span className="text-lg font-semibold xl:text-base">{money(goalAmount || 0)}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Progress 
                    value={progressValue} 
                    className="h-2.5 bg-muted"
                  />
                  <div className="text-right text-sm text-muted-foreground">
                    {progressValue.toFixed(0)}% completed
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No goal yet. Use <span className="font-medium text-foreground">Create Goals</span> to set an amount and track your progress.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel
          title="Expenses over time"
          description="Spending per day or per month"
          action={rangeSelect(range, setRange, [
            ["last 7 days", "Last 7 days"],
            ["last 30 days", "Last 30 days"],
            ["last month", "Last month"],
            ["last 6 months", "Last 6 months"],
            ["last year", "Last year"],
          ])}
        >
          <DailySpendingChart range={range} />
        </Panel>
        <Panel
          title="Expenses vs savings"
          description="Per month or per year"
          action={rangeSelect(rangeBar, setRangeBar, [
            ["last 6 months", "Last 6 months"],
            ["last 6 year", "Last 6 years"],
          ])}
        >
          <CustomBarChart range={rangeBar} />
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <CustomPieChart
          categoryNames={(budgetCategories?.categories ?? []).map((c: any) => String(c?.name ?? ""))}
        />
        <Panel
          title="Recent budgets"
          action={
            <Button variant="outline" size="sm" onClick={() => handleSeeAll("/my-budget")}>
              See all
            </Button>
          }
        >
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <thead className={tableStyles.head}>
                <tr>
                  <th scope="col" className={tableStyles.th}>Category</th>
                  <th scope="col" className={tableStyles.th}>Spent</th>
                  <th scope="col" className={tableStyles.th}>Limit</th>
                </tr>
              </thead>
              <tbody>
                {budgetsLoading ? (
                  [0, 1, 2].map((i) => (
                    <tr key={i} className={tableStyles.row}>
                      <td colSpan={3} className={tableStyles.td}>
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))
                ) : budgetCategories?.categories?.length > 0 ? (
                  budgetCategories.categories.slice(0, 5).map((budget: any) => (
                    <tr key={budget._id} className={tableStyles.row}>
                      <td className={tableStyles.td}>{budget?.name}</td>
                      <td className={tableStyles.td}>{money(Number(budget?.spent || 0))}</td>
                      <td className={tableStyles.td}>{money(Number(budget?.limit || 0))}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className={tableStyles.empty}>
                      <p>No budgets yet.</p>
                      <Link href="/my-budget" className="mt-1 inline-block font-medium text-primary hover:underline">
                        Create your first budget
                      </Link>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <LatestExpenseTable />
      </div>
    </div>
  );
};

export default Home;