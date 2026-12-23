"use client";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Stat } from "@/components/layout/Page";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { CalendarIcon, Loader2 } from "lucide-react";
import React, { useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";
import ReactMarkdown, { Components } from 'react-markdown';




// "1234.5" -> "1,234.50 USD" (falls back to the plain number for unknown codes).
const formatMoney = (value: number, currency?: string) => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "USD",
    }).format(value ?? 0);
  } catch {
    return `${Number(value ?? 0).toFixed(2)} ${currency ?? ""}`.trim();
  }
};

const MyFeedBack = () => {
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<any>(null);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      toast({ title: "Pick both dates", description: "Choose a start date and an end date.", variant: "destructive" });
      return;
    }
    if (endDate < startDate) {
      toast({ title: "Check the dates", description: "The end date must be after the start date.", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      // Send the calendar days as "YYYY-MM-DD" so the server matches whole days.
      const day = (d: Date) => format(d, "yyyy-MM-dd");
      const response = await axios.post("/api/feedback", {
        startDate: day(startDate),
        endDate: day(endDate),
      });

      if (response.data.success) {
        setFeedback(response.data.data);
        toast({
          title: "Success",
          description: response.data.message,
        });
      }

      setIsSubmitting(false);
    } catch (error) {
      console.error("Error getting feedback:", error);

      const axiosError = error as AxiosError<ApiResponse>;

      // Default error message
      let errorMessage =
        axiosError.response?.data.message ??
        "There was a problem with your request. Please try again.";

      toast({
        title: "Failed getting Feedback",
        description: errorMessage,
        variant: "destructive",
      });

      setIsSubmitting(false);
    }
  };

  const customComponents: Components = {
    h1: ({ node, ...props }) => (
      <h3 className="mt-4 mb-2 text-lg font-semibold text-foreground" {...props} />
    ),
    h2: ({ node, ...props }) => (
      <h3 className="mt-4 mb-2 text-base font-semibold text-foreground" {...props} />
    ),
    h3: ({ node, ...props }) => (
      <h4 className="mt-3 mb-1 font-medium text-foreground" {...props} />
    ),
    p: ({ node, ...props }) => (
      <p className="py-1 leading-relaxed text-foreground/85" {...props} />
    ),
    ul: ({ node, ...props }) => (
      <ul className="mb-2 list-disc space-y-1.5 pl-5 text-foreground/85" {...props} />
    ),
    ol: ({ node, ...props }) => (
      <ol className="mb-2 list-decimal space-y-1.5 pl-5 text-foreground/85" {...props} />
    ),
    li: ({ node, ...props }) => <li className="leading-relaxed" {...props} />,
    strong: ({ node, ...props }) => <strong className="font-semibold text-foreground" {...props} />,
  };

  return (
    <div>
      <PageHeader
        title="AI Feedback"
        description="Personalised tips on where your money goes and how to reach your savings goal."
      />
      <Panel
        title="Choose a period"
        description="The AI looks at your expenses in this period, your budget limits, salary and savings goal."
      >
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 md:flex-row md:items-end">
              <div className="grid w-full flex-1 items-end gap-4 sm:grid-cols-2">
                <div className="flex flex-col space-y-1.5">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !startDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {startDate ? (
                          format(startDate, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={startDate}
                        onSelect={setStartDate}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="flex flex-col space-y-1.5">
                  <Label htmlFor="endDate">End Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !endDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {endDate ? (
                          format(endDate, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={endDate}
                        onSelect={setEndDate}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
                <Button type="submit" disabled={isSubmitting} className="w-full md:w-auto">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analysing... (up to a minute)
                    </>
                  ) : (
                    "Get feedback"
                  )}
                </Button>
            </form>
      </Panel>
      <Panel className="mt-6" title="Your feedback">
          {!feedback && !isSubmitting && (
            <p className="text-sm text-muted-foreground">
              Pick a start and end date above, then press Get feedback.
            </p>
          )}
          {isSubmitting && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              Analysing your expenses. This can take up to a minute.
            </p>
          )}

          {feedback && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="Monthly salary"
                  value={feedback.monthlySalary > 0 ? formatMoney(feedback.monthlySalary, feedback.currency) : "Not set"}
                />
                <Stat label="Current savings" value={formatMoney(feedback.currentSave, feedback.currency)} />
                <Stat
                  label="Savings goal"
                  value={feedback.goalAmount > 0 ? formatMoney(feedback.goalAmount, feedback.currency) : "Not set"}
                />
                <Stat label="Spent in this period" value={formatMoney(feedback.totalSpent, feedback.currency)} />
              </div>
              {!(feedback.monthlySalary > 0) && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Tip: add your monthly salary on the My Profile page for better advice.
                </p>
              )}

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,260px)_1fr]">
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">Spending by category</h3>
                  <ul className="divide-y rounded-lg border text-sm">
                    {feedback?.expensesByCategory?.map(
                      (expense: any, index: number) => (
                        <li key={index} className="flex justify-between gap-3 px-3 py-2">
                          <span className="truncate text-muted-foreground">{expense._id}</span>
                          <span className="font-medium">{formatMoney(expense.totalAmount, feedback.currency)}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>
                <div className="min-w-0">
                  <h3 className="mb-2 text-sm font-semibold text-foreground">Recommendations</h3>
                  <div className="text-sm">
                    <ReactMarkdown components={customComponents}>
                      {feedback.recommendations}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            </>
          )}
      </Panel>
    </div>
  );
};

export default MyFeedBack;