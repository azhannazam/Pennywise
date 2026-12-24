"use client";
import { useMoney } from "@/context/CurrencyContext";

import BudgetCard from "@/components/BudgetCard";
import { PageHeader, Panel, Stat, tableStyles } from "@/components/layout/Page";
import { colorForCategory, sortByName } from "@/lib/chartColors";
import { Button, buttonVariants } from "@/components/ui/button";
import { FiEdit3 } from "react-icons/fi";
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
import { NumberInput } from "@/components/ui/number-input";
import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { budgetSchema } from "@/schemas/budgetSchema";
import { useToast } from "@/components/ui/use-toast";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Loader2, ChevronLeft, ChevronRight, CalendarDays, Wallet, DollarSign, PiggyBank, Plus } from "lucide-react";
import { User } from "next-auth";
import { useSession } from "next-auth/react"; // FIX: Corrected import syntax
import { RiDeleteBin6Line } from "react-icons/ri";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";

// Import Recharts components for charts
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

// Define interfaces for better type safety
interface Budget {
  _id: string;
  name: string;
  limit: number;
  spent: number;
  // Add other properties if they exist
}

interface BudgetCategoriesResponse {
  _id: string; // Assuming an ID for the overall budget collection
  categories: Budget[];
  // Add other properties if they exist
}


// CreateCard component (reverted to original structure, but with enhanced styling)
const CreateCard = ({ fetchUserBudgets }: { fetchUserBudgets: () => void }) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false); // State to control dialog open/close

  const form = useForm<z.infer<typeof budgetSchema>>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      name: "",
      limit: 0,
    },
  });

  const onSubmit = async (data: z.infer<typeof budgetSchema>) => {
    setIsSubmitting(true);
    try {
      const response = await axios.post<ApiResponse>(
        "/api/budget/create-budget",
        data
      );

      toast({
        title: "Success",
        description: response.data.message,
      });

      if (response.data.success) {
        fetchUserBudgets();
        form.reset(); // Reset form fields after successful creation
        setIsDialogOpen(false); // Close dialog on success
      }

      setIsSubmitting(false);
    } catch (error) {
      console.error("Error during budget creation:", error);

      const axiosError = error as AxiosError<ApiResponse>;

      let errorMessage = axiosError.response?.data.message || "There was a problem creating your budget. Please try again.";

      toast({
        title: "Create Budget Failed",
        description: errorMessage,
        variant: "destructive",
      });

      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-full min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="h-7 w-7" />
          <span className="text-base font-semibold">Create new budget</span>
        </button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Create New Budget</DialogTitle>
          <DialogDescription>
            By creating a new budget, you&apos;re setting a new category for your expenses.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                name="name"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Budget Name</FormLabel>
                    <Input
                      {...field}
                      placeholder="e.g., Food, Education, Transport"
                      name="name"

                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="limit"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Budget amount</FormLabel>
                    <NumberInput
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      inputMode="decimal"
                      step="0.01"
                      placeholder="e.g. 500"
                      value={field.value}
                      onValueChange={field.onChange}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter className="pt-4">
                <Button type="submit" disabled={isSubmitting} className="w-full">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Please wait
                    </>
                  ) : (
                    "Create Budget"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
};


// Dialog to change one category's monthly limit. It keeps its own input state, so a
// value typed for one category never carries over to another.
const EditLimitDialog = ({
  budget,
  onSaved,
}: {
  budget: Budget;
  onSaved: () => void;
}) => {
  const money = useMoney();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState<string>(String(budget.limit));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const value = Number(limit);
    if (!Number.isFinite(value) || value <= 0) {
      toast({ title: "Invalid limit", description: "Enter an amount greater than 0.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const response = await axios.put<ApiResponse>("/api/budget/reset-budget", {
        category: budget.name,
        limit: value,
      });
      toast({ title: "Limit updated", description: response.data.message });
      setOpen(false);
      onSaved();
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      toast({
        title: "Update failed",
        description: axiosError.response?.data.message || "Error updating the limit",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setLimit(String(budget.limit));
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Edit ${budget.name} limit`} className="text-primary hover:text-primary">
          <FiEdit3 size={18} />
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Edit Budget Limit</DialogTitle>
          <DialogDescription>
            Change the monthly limit for this category. Spending is counted per month automatically.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div>
            <p className="mb-2"><b>Category: </b><span className="font-semibold">{budget.name}</span></p>
            <p className="mb-2"><b>Spent this month: </b><span className="font-semibold">{money(budget.spent)}</span></p>
            <p><b>Current limit: </b><span className="font-semibold">{money(budget.limit)}</span></p>
          </div>
          <div className="w-full flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
            <Label htmlFor={`limit-${budget._id}`} className="flex-shrink-0">
              New limit
            </Label>
            <Input
              id={`limit-${budget._id}`}
              type="number"
              inputMode="decimal"
              step="0.01"
              min={0.01}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="flex-grow"
            />
          </div>
        </div>
        <DialogFooter className="pt-4">
          <Button
            onClick={save}
            disabled={saving}
            className="w-full"
          >
            {saving ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>) : "Save Limit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const toMonthParam = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const MyBudget = () => {
  const money = useMoney();
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategoriesResponse | null>(null);
  const { data: session } = useSession();
  const { toast } = useToast();
  const [loading, setLoading] = useState<boolean>(false);

  // State for current month/year navigation
  const [currentDate, setCurrentDate] = useState(new Date());

  // Calculate total budget, spent, and remaining
  const totalBudgetLimit = budgetCategories?.categories?.reduce((sum, budget) => sum + budget.limit, 0) || 0;
  const totalSpent = budgetCategories?.categories?.reduce((sum, budget) => sum + budget.spent, 0) || 0;
  const totalRemaining = totalBudgetLimit - totalSpent;

  // Data for the Pie Chart
  // Sorted by name; colours come from the category name, so they match the dashboard.
  const pieChartData = sortByName(budgetCategories?.categories?.map(budget => ({
    name: budget.name,
    value: budget.limit, // Using limit for distribution
  })));

  // Function to navigate months
  const navigateMonth = (direction: 'prev' | 'next') => {
    // Always step from the 1st so e.g. 31 Jan -> Feb doesn't skip to March.
    setCurrentDate(prevDate =>
      new Date(prevDate.getFullYear(), prevDate.getMonth() + (direction === 'next' ? 1 : -1), 1)
    );
  };
  const monthParam = toMonthParam(currentDate);

  const fetchUserBudgets = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get<ApiResponse>("/api/budget/get-budget", {
        params: { month: monthParam },
      });
      if (response.data.success) {
        setBudgetCategories(response.data.data as BudgetCategoriesResponse);
      } else {
        setBudgetCategories(null);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      // 404 just means no budget has been created yet: show the empty state, not an error.
      if (axiosError.response?.status === 404) {
        setBudgetCategories({ _id: "", categories: [] });
        return;
      }
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching user budgets.";
      toast({
        title: "Fetch Budgets Failed",
        description: errorMessage,
        variant: "destructive",
      });
      setBudgetCategories(null); // Clear categories on error
    } finally {
      setLoading(false);
    }
  }, [toast, monthParam]);

  useEffect(() => {
    if (session) {
      fetchUserBudgets();
    }
  }, [session, fetchUserBudgets]);

  const handleDeleteCategory = async (
    budgetId: string,
    categoryName: string
  ) => {
    try {
      const response = await axios.delete(
        `/api/budget/delete-budget/${budgetId}?name=${encodeURIComponent(categoryName)}`
      );
      if (response.data.success) {
        toast({
          title: "Category Deleted",
          description: response.data.message,
          variant: "default",
        });
        fetchUserBudgets(); // Refresh the budget categories after deletion
      } else {
        toast({
          title: "Error Deleting Category",
          description: response.data.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      toast({
        title: "Error",
        description: axiosError.response?.data.message || "An unexpected error occurred while deleting.",
        variant: "destructive",
      });
    }
  };

  const monthLabel = currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div>
      <PageHeader
        title="My Budget"
        description="Set a monthly limit for each category and see how much is left."
        actions={
          <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
            <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => navigateMonth('prev')}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <span className="flex min-w-[150px] items-center justify-center gap-2 text-sm font-semibold">
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
              {monthLabel}
            </span>
            <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => navigateMonth('next')}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat icon={<Wallet className="h-4 w-4" />} label="Total budget" value={money(totalBudgetLimit)} />
        <Stat icon={<DollarSign className="h-4 w-4" />} label="Total spent" value={money(totalSpent)} />
        <Stat
          icon={<PiggyBank className="h-4 w-4" />}
          label="Remaining"
          value={money(totalRemaining)}
          tone={totalRemaining < 0 ? "bad" : "good"}
        />
      </div>

      <Panel className="mt-6" title="Budget categories" description={`Spending against each limit in ${monthLabel}.`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <CreateCard fetchUserBudgets={fetchUserBudgets} />
          {loading && (
            <div className="flex min-h-[160px] items-center justify-center rounded-xl border text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="ml-3">Loading budgets...</span>
            </div>
          )}
          {!loading && Array.isArray(budgetCategories?.categories) && budgetCategories.categories.length === 0 && (
            <div className="flex min-h-[160px] flex-col items-center justify-center rounded-xl border p-4 text-center text-muted-foreground sm:col-span-1 lg:col-span-2">
              <p className="font-semibold text-foreground">No budget categories yet.</p>
              <p className="mt-1 text-sm">Use &quot;Create new budget&quot; to add your first one.</p>
            </div>
          )}
          {!loading && Array.isArray(budgetCategories?.categories) && budgetCategories.categories.length > 0 && budgetCategories.categories.map((budget: Budget) => (
            <BudgetCard key={budget._id} budget={budget} />
          ))}
        </div>
      </Panel>

        {/* Budget Distribution Chart */}
        {/* FIX: Changed conditional rendering to use Array.isArray */}
        {Array.isArray(budgetCategories?.categories) && budgetCategories.categories.length > 0 && (
          <Panel className="mt-6" title="Budget distribution" description="How your total budget is split between categories.">
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="50%"
                    // Sized relative to the box so it fits a phone screen too.
                    outerRadius="70%"
                    innerRadius="42%" // Donut chart effect
                    paddingAngle={5} // Space between slices
                    dataKey="value"
                    labelLine={false}
                    // Only the percentage on the slice: the legend below names each
                    // category, and long names were cut off on small screens.
                    label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                  >
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={colorForCategory(entry.name, pieChartData.map((d) => d.name))} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => money(value)}
                    contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--popover-foreground))' }}
                    itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '20px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        )}


        <Panel className="mt-6" title="Budget details">
        <p className="sm:hidden text-xs text-muted-foreground pb-2">
          Swipe the table sideways to see Edit and Delete.
        </p>
        <div className={tableStyles.wrapper}>
          <table className={`${tableStyles.table} min-w-[520px]`}>
            <thead className={tableStyles.head}>
              <tr>
                <th scope="col" className={tableStyles.th}>Category</th>
                <th scope="col" className={tableStyles.th}>Spent this month</th>
                <th scope="col" className={tableStyles.th}>Limit</th>
                <th scope="col" className={`${tableStyles.th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className={tableStyles.empty}>
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                    <span className="mt-2 block">Loading budget details...</span>
                  </td>
                </tr>
              ) : (Array.isArray(budgetCategories?.categories) && budgetCategories.categories.length > 0) ? ( // FIX: Changed conditional rendering to use Array.isArray
                budgetCategories.categories.map((budget: Budget) => (
                  <tr key={budget._id} className={tableStyles.row}>
                    <td className={`${tableStyles.td} font-medium text-foreground`}>{budget.name}</td>
                    <td className={tableStyles.td}>{money(budget.spent)}</td>
                    <td className={tableStyles.td}>{money(budget.limit)}</td>
                    <td className={`${tableStyles.td} py-1.5`}>
                      <div className="flex items-center justify-end gap-1">
                      <EditLimitDialog budget={budget} onSaved={fetchUserBudgets} />
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive-ghost" size="icon" aria-label={`Delete ${budget.name}`}>
                            <RiDeleteBin6Line size={18} />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-xl">Delete this budget?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This action cannot be undone. This will permanently delete this budget category and remove its data from our servers.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter className="gap-2">
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() =>
                                handleDeleteCategory(
                                  budgetCategories?._id || '',
                                  budget.name
                                )
                              }
                              className={buttonVariants({ variant: "destructive" })}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className={tableStyles.empty}>
                    No budget categories yet. Create one above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </Panel>
    </div>
  );
};

export default MyBudget;
