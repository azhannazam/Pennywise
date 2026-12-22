"use client";
import { Button } from "@/components/ui/button";
import { PageHeader, Pager, Panel, tableStyles } from "@/components/layout/Page";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useSession } from "next-auth/react";
import { User } from "next-auth";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";
import { useForm } from "react-hook-form";
import { expenseSchema } from "@/schemas/expenseSchema";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/components/ui/use-toast";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

type ExpenseRow = {
  _id: string;
  category: string;
  amount: number;
  date: string;
  description?: string;
};

// Edit an existing expense (amount, date, category, description).
const EditExpenseDialog = ({
  expense,
  categories,
  onSaved,
}: {
  expense: ExpenseRow;
  categories: { _id: string; name: string }[];
  onSaved: () => void;
}) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  const reset = () => {
    setAmount(String(expense.amount));
    setDate(new Date(expense.date).toISOString().slice(0, 10));
    setCategory(expense.category);
    setDescription(expense.description ?? "");
  };

  const save = async () => {
    setSaving(true);
    try {
      const response = await axios.put<ApiResponse>(
        `/api/expense/update-expense/${expense._id}`,
        { amount: Number(amount), date, category, description }
      );
      toast({ title: "Expense updated", description: response.data.message });
      setOpen(false);
      onSaved();
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      toast({
        title: "Update failed",
        description: axiosError.response?.data.message ?? "Error updating expense",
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
        if (next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-primary hover:text-primary">Edit</Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Expense</DialogTitle>
          <DialogDescription>Change the details and save.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor={`amount-${expense._id}`}>Amount</Label>
            <Input id={`amount-${expense._id}`} type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`date-${expense._id}`}>Date</Label>
            <Input id={`date-${expense._id}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a Category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c._id} value={c.name}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`desc-${expense._id}`}>Description</Label>
            <Input id={`desc-${expense._id}`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={save} disabled={saving} className="w-full">
            {saving ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>) : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Expenses = () => {
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [date, setDate] = useState<Date>(() => new Date());
  const [budgetCategories, setBudgetCategories] = useState<any>({});
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);

  const { data: session } = useSession();
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [timeFilter, setTimeFilter] = useState<string | null>(null);
  const [searchCategory, setSearchCategory] = useState<string | null>(null);
  const user: User = session?.user;
  const { toast } = useToast();

  const form = useForm<z.infer<typeof expenseSchema>>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      description: "",
      amount: 0,
      date: todayISO(),
      category: "",
    },
  });

  const fetchUserBudgets = useCallback(async () => {
    try {
      const response = await axios.get<ApiResponse>("/api/budget/get-budget");
      if (response.data.success) {
        setBudgetCategories(response.data.data);
      }
    } catch {
      // 404 = no budget yet; the form shows a hint below the category field.
      setBudgetCategories({});
    }
  }, []);

  const fetchUserExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get<any>("/api/expense/get-expenses", {
        params: {
          time: timeFilter,
          search: searchCategory,
          page: currentPage,
          limit: 5,
        },
      });

      if (response.data.success) {
        const pages = response.data.pagination.totalPages;
        setExpenses(response.data.data);
        setTotalPages(pages);
        // e.g. after deleting the only item on the last page, step back a page.
        if (currentPage > pages) setCurrentPage(pages);
      } else {
        setExpenses([]);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      setExpenses([]);
      toast({
        title: "Could not load expenses",
        description: axiosError.response?.data.message ?? "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [timeFilter, searchCategory, currentPage, toast]);

  useEffect(() => {
    if (session) {
      fetchUserBudgets();
      fetchUserExpenses();
    }
  }, [session, fetchUserBudgets, fetchUserExpenses]);

  const onSubmit = async (data: z.infer<typeof expenseSchema>) => {
    setIsSubmitting(true);
    try {
      const response = await axios.post<ApiResponse>(
        "/api/expense/create-expense",
        data
      );

      toast({
        title: "Success",
        description: response.data.message,
      });

      setIsSubmitting(false);

      if (response.data.success) {
        form.reset({ description: "", amount: 0, date: todayISO(), category: data.category });
        setDate(new Date());
        fetchUserExpenses();
      }
    } catch (error) {
      console.error("Error during expense creation:", error);

      const axiosError = error as AxiosError<ApiResponse>;

      // Default error message
      let errorMessage =
        axiosError.response?.data.message ??
        "There was a problem with your request. Please try again.";

      toast({
        title: "Create Expense Failed",
        description: errorMessage,
        variant: "destructive",
      });

      setIsSubmitting(false);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    try {
      const response = await axios.delete(
        `/api/expense/delete-expense/${expenseId}`
      );
      if (response.data.success) {
        toast({
          title: "Delete Expense",
          description: response.data.message,
          variant: "default",
        });
        fetchUserExpenses();
      } else {
        toast({
          title: "Error deleting Expense",
          description: response.data.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      toast({
        title: "Error deleting expense",
        description: axiosError.response?.data.message ?? "Please try again.",
        variant: "destructive",
      });
    }
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);

    // Extract day, month, and year
    const day = date.getUTCDate();
    const month = date.getUTCMonth() + 1; // Months are zero-based
    const year = date.getUTCFullYear();

    // Return the formatted date as '17/6/2025' (day/month/year)
    return `${day}/${month}/${year}`;
  };

  return (
    <div>
      <PageHeader
        title="My Expenses"
        description="Record what you spend and look back through your history."
      />
      <Panel title="Add new expense" description="Pick the budget category the expense belongs to.">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2">
              <FormField
                name="description"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <Input {...field} placeholder="Add a small description" />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="amount"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount</FormLabel>
                    <Input
                      {...field}
                      type="number"
                      onChange={(e) => field.onChange(Number(e.target.value))}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="date"
                control={form.control}
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !date && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {date ? (
                            format(date, "PPP")
                          ) : (
                            <span>Pick a date</span>
                          )}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={date}
                          onSelect={(selectedDate) => {
                            if (selectedDate) {
                              // Show the picked day and send that same calendar day.
                              setDate(selectedDate);
                              field.onChange(format(selectedDate, "yyyy-MM-dd"));
                            }
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="category"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select value={field.value} onValueChange={(value) => field.onChange(value)}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a Category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Category</SelectLabel>
                          {budgetCategories?.categories?.map(
                            (category: any) => (
                              <SelectItem
                                key={category?._id}
                                value={category?.name}
                              >
                                {category?.name}
                              </SelectItem>
                            )
                          )}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    {!budgetCategories?.categories?.length && (
                      <p className="text-sm text-amber-500">
                        No budget categories yet. Create one on the My Budget page first.
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" disabled={isSubmitting} className="md:col-span-2 md:justify-self-start">
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Please wait
                  </>
                ) : (
                  "Create Expense"
                )}
              </Button>
            </form>
          </Form>
      </Panel>
      <Panel className="mt-6" title="Expense history">
          <div className="flex flex-col flex-wrap gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Select
                defaultValue=""
                onValueChange={(value) => {
                  setTimeFilter(value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Time range</SelectLabel>
                    <SelectItem value="last 7 days">Last 7 days</SelectItem>
                    <SelectItem value="last 30 days">Last 30 days</SelectItem>
                    <SelectItem value="last month">Last month</SelectItem>
                    <SelectItem value="last 6 months">Last 6 months</SelectItem>
                    <SelectItem value="last year">Last year</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <label htmlFor="table-search" className="sr-only">
              Search
            </label>
            <div className="relative w-full sm:w-auto">
              <div className="absolute inset-y-0 left-0 flex items-center ps-3 pointer-events-none">
                <svg
                  className="w-4 h-4 text-muted-foreground"
                  aria-hidden="true"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fillRule="evenodd"
                    d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <Input
                type="text"
                id="table-search"
                className="w-full ps-9 sm:w-72"
                placeholder="Search category"
                value={searchCategory || ""}
                onChange={(e) => {
                  setSearchCategory(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>

          {/* The table scrolls sideways on small screens instead of being cut off. */}
          <p className="sm:hidden text-xs text-muted-foreground pb-2">
            Swipe the table sideways to see Details, Edit and Delete.
          </p>
          <div className={tableStyles.wrapper}>
          <table className={`${tableStyles.table} min-w-[560px]`}>
            <thead className={tableStyles.head}>
              <tr>
                <th scope="col" className={tableStyles.th}>Date</th>
                <th scope="col" className={tableStyles.th}>Category</th>
                <th scope="col" className={tableStyles.th}>Amount</th>
                <th scope="col" className={`${tableStyles.th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className={tableStyles.empty}>
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" />
                  </td>
                </tr>
              ) : expenses.length > 0 ? (
                expenses.map((expense, index) => (
                  <tr key={expense._id} className={tableStyles.row}>
                    <td className={tableStyles.td}>{formatDate(expense.date)}</td>
                    <td className={tableStyles.td}>{expense.category}</td>
                    <td className={tableStyles.td}>${Number(expense.amount || 0).toFixed(2)}</td>
                    <td className={`${tableStyles.td} py-1.5`}>
                      <div className="flex items-center justify-end gap-1">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-primary hover:text-primary">Details</Button>
                        </DialogTrigger>
                        <DialogContent className="w-[calc(100%-2rem)] max-w-md">
                          <DialogHeader>
                            <DialogTitle>Expense details</DialogTitle>
                            <DialogDescription className="break-words">
                              {expense?.description}
                            </DialogDescription>
                          </DialogHeader>
                          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 py-2 text-sm">
                            <dt className="text-muted-foreground">Category</dt>
                            <dd>{expense?.category}</dd>
                            <dt className="text-muted-foreground">Amount</dt>
                            <dd>${Number(expense?.amount || 0).toFixed(2)}</dd>
                            <dt className="text-muted-foreground">Date</dt>
                            <dd>{formatDate(expense.date)}</dd>
                          </dl>
                        </DialogContent>
                      </Dialog>
                      <EditExpenseDialog
                        expense={expense}
                        categories={budgetCategories?.categories ?? []}
                        onSaved={fetchUserExpenses}
                      />
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label="Delete expense" className="text-red-500 hover:bg-red-500/10 hover:text-red-500">
                            <RiDeleteBin6Line size={18} />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-xl">
                              Delete this expense?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              This action cannot be undone. This will
                              permanently delete this expense and remove your
                              data from our servers.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter className="gap-2">
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDeleteExpense(expense?._id)}
                              className="bg-red-600 text-white hover:bg-red-700"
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
                    No expenses found. Add a new expense above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
          <Pager
            page={currentPage}
            totalPages={totalPages}
            onPrev={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
            onNext={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
          />
      </Panel>
    </div>
  );
};

export default Expenses;