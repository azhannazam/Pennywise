import { useMoney } from "@/context/CurrencyContext";
// components/BudgetCard.tsx
// This component displays an individual budget category with a progress bar and status.

import React from 'react';
import { Card, CardContent } from './ui/card'; // Ensure CardContent is imported

// Define the interface for a single budget item for better type safety
// This aligns with the 'Budget' interface used in page.tsx
interface Budget {
  _id: string; // Added _id for consistency with page.tsx
  name: string;
  limit: number;
  spent: number;
  // 'item?' was in your original, but not used. Keeping it out for simplicity
  // unless it's explicitly needed elsewhere.
}

interface BudgetCardProps {
  budget: Budget;
}

const BudgetCard: React.FC<BudgetCardProps> = ({ budget }) => {
  const money = useMoney();
  // Calculate the percentage of the budget spent
  const percentageSpent = budget.limit > 0 ? (budget.spent / budget.limit) * 100 : 0;

  // Determine the color of the progress bar based on the percentage spent
  let progressColorClass = "bg-green-500"; // Green for under budget
  if (percentageSpent > 75 && percentageSpent <= 100) {
    progressColorClass = "bg-yellow-500"; // Yellow for approaching limit (75-100%)
  } else if (percentageSpent > 100) {
    progressColorClass = "bg-red-500"; // Red for over budget (>100%)
  }

  return (
    <Card className="flex h-full min-h-[160px] w-full flex-col justify-between p-4 sm:p-5">
      <CardContent className="flex flex-col p-0">
        {/* Budget Name */}
        <h3 className="mb-1 max-w-full truncate text-lg font-semibold text-foreground">
          {budget.name}
        </h3>
        {/* Spent vs. Limit */}
        <p className="text-sm text-muted-foreground">
          Spent: <span className="font-medium">{money(budget.spent)}</span> / Limit: <span className="font-medium">{money(budget.limit)}</span>
        </p>
      </CardContent>

      {/* Progress Bar */}
      <div className="w-full mt-4">
        <div className="h-2.5 w-full rounded-full bg-muted">
          {/* The width of the inner div is dynamically set based on percentageSpent */}
          {/* Math.min(percentageSpent, 100) caps the visual bar at 100% even if over budget */}
          <div
            className={`h-2.5 rounded-full ${progressColorClass}`}
            style={{ width: `${Math.min(percentageSpent, 100)}%` }}
          ></div>
        </div>
        {/* How much is left (or how far over), and the percentage used */}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs font-medium">
          <span className={percentageSpent > 100 ? "text-red-500" : percentageSpent > 75 ? "text-yellow-500" : "text-muted-foreground"}>
            {budget.spent > budget.limit
              ? `${money(budget.spent - budget.limit)} over`
              : `${money(budget.limit - budget.spent)} left`}
          </span>
          <span className={percentageSpent > 100 ? "text-red-500" : "text-muted-foreground"}>
            {percentageSpent.toFixed(0)}% used
          </span>
        </div>
      </div>
    </Card>
  );
}

export default BudgetCard;
