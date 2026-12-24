"use client";
import MarketTrendChart from "@/components/chart/MarketTrendChart";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { PageHeader, Pager, Panel, tableStyles } from "@/components/layout/Page";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Form, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { stockData } from "@/constants";
import { stockSchema } from "@/schemas/stockSchema";
import { ApiResponse } from "@/types/ApiResponse";
import { zodResolver } from "@hookform/resolvers/zod";
import axios, { AxiosError } from "axios";
import { Loader2 } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { RiDeleteBin6Line } from "react-icons/ri";
import { z } from "zod";

const timeAgo = (timestamp: number) => {
  const now = Date.now();
  const differenceInSeconds = Math.floor(now / 1000) - timestamp;

  const secondsInHour = 3600;
  const secondsInDay = 86400;

  if (differenceInSeconds < secondsInHour) {
    const minutes = Math.floor(differenceInSeconds / 60);
    return `${minutes} minute${minutes !== 1 ? "s" : ""} ago`;
  } else if (differenceInSeconds < secondsInDay) {
    const hours = Math.floor(differenceInSeconds / secondsInHour);
    return `${hours} hour${hours !== 1 ? "s" : ""} ago`;
  } else {
    const days = Math.floor(differenceInSeconds / secondsInDay);
    return `${days} day${days !== 1 ? "s" : ""} ago`;
  }
};

// News images come from many different websites, which next/image would reject
// (only whitelisted hosts are allowed) and crash the page. A plain <img> works for
// any host; if the image is missing or fails to load, nothing is shown.
const NewsImage = ({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
};

// Rows for the stock "Details" dialog. Live data has price/change/volume; the built-in
// sample data also has company details. Only fields that exist are shown.
const StockDetails = ({ stock }: { stock: any }) => {
  const d = stock?.details ?? {};
  const rows = (
    [
      ["Price", stock?.price ? `$${stock.price}` : undefined],
      ["Change", stock?.change_amount ? `${stock.change_amount} (${stock.change_percentage ?? ""})` : undefined],
      ["Volume", stock?.volume],
      ["Name", d.Name],
      ["Asset type", d.AssetType],
      ["Sector", d.Sector],
      ["Industry", d.Industry],
      ["Country", d.Country],
      ["Currency", d.Currency],
      ["Address", d.Address],
    ] as [string, string | undefined][]
  ).filter(([, v]) => v !== undefined && v !== null && v !== "");

  return (
    <div className="flex flex-col gap-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex gap-5">
          <span className="w-24 flex-shrink-0 text-muted-foreground">{label}</span>
          <p className="break-words">{value}</p>
        </div>
      ))}
      {d.OfficialSite && (
        <a href={d.OfficialSite} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-4 hover:underline">
          Official website
        </a>
      )}
      <a
        href={`https://finance.yahoo.com/quote/${encodeURIComponent(stock?.ticker ?? "")}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline-offset-4 hover:underline"
      >
        View live quote on Yahoo Finance
      </a>
    </div>
  );
};


// One table for both "Top gainers" and "Top losers".
const MarketTable = ({ rows, loading }: { rows?: any[]; loading: boolean }) => (
  <div className={tableStyles.wrapper}>
    <table className={`${tableStyles.table} min-w-[480px]`}>
      <thead className={tableStyles.head}>
        <tr>
          <th scope="col" className={tableStyles.th}>Ticker</th>
          <th scope="col" className={tableStyles.th}>Price</th>
          <th scope="col" className={tableStyles.th}>Volume</th>
          <th scope="col" className={`${tableStyles.th} text-right`}>Actions</th>
        </tr>
      </thead>
      <tbody>
        {loading ? (
          <tr>
            <td colSpan={4} className={tableStyles.empty}>
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
            </td>
          </tr>
        ) : rows && rows.length > 0 ? (
          rows.map((stock: any, index: number) => (
            <tr key={stock?.ticker ?? index} className={tableStyles.row}>
              <td className={`${tableStyles.td} font-medium text-foreground`}>{stock?.ticker}</td>
              <td className={tableStyles.td}>${stock?.price}</td>
              <td className={tableStyles.td}>{Number(stock?.volume || 0).toLocaleString()}</td>
              <td className={`${tableStyles.td} py-1.5`}>
                <div className="flex items-center justify-end gap-1">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-primary hover:text-primary">
                        Details
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="w-[calc(100%-2rem)] max-w-md">
                      <DialogHeader>
                        <DialogTitle>{stock?.ticker}</DialogTitle>
                        <DialogDescription>Key facts about this stock.</DialogDescription>
                      </DialogHeader>
                      <StockDetails stock={stock} />
                    </DialogContent>
                  </Dialog>
                  <Button asChild variant="ghost" size="sm" className="text-primary hover:text-primary">
                    <a
                      href={`https://finance.yahoo.com/quote/${encodeURIComponent(stock?.ticker ?? "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Live quote
                    </a>
                  </Button>
                </div>
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={4} className={tableStyles.empty}>
              No market data available right now.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
);

const MyInvestment = () => {
  const [investmentData, setInvestmentData] = useState<any>({});
  // True when live market data is unavailable and the built-in sample is shown.
  const [isSampleData, setIsSampleData] = useState(false);
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [userStocks, setUserStocks] = useState<any>({});
  const [stockNews, setStockNews] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const form = useForm<z.infer<typeof stockSchema>>({
    resolver: zodResolver(stockSchema),
    defaultValues: {
      symbol: "",
      price: 0,
      volume: 0,
    },
  });

  const fetchStockData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get<any>("/api/investment/market-trends");
      const result = response.data?.data;
      if (response.data.success && result?.topGainers?.length > 0) {
        setInvestmentData(result);
        setIsSampleData(false);
      } else {
        setInvestmentData(stockData);
        setIsSampleData(true);
      }
    } catch {
      // Free API limit reached or no key: show the labelled sample data instead.
      setInvestmentData(stockData);
      setIsSampleData(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUserStocks = useCallback(async () => {
    try {
      const response = await axios.get<ApiResponse>(
        "/api/investment/user-stocks"
      );
      if (response.data.success) {
        setUserStocks(response.data.data);
      } else {
        toast({
          title: "Error",
          description: response.data.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching user details";
      
    }
  }, [toast]);

  const fetchStockNews = useCallback(async () => {
    try {
      const response = await axios.get<any>(
        "/api/investment/stock-news" // Replace with your actual API endpoint
      );
      if (response.data.success) {
        const flattenedNews = response.data.data.flat();
        setStockNews(flattenedNews);
      } else {
        console.log(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ?? "Error while fetching stock news";
      
    }
  }, []);

  useEffect(() => {
    fetchStockData();
    fetchUserStocks();
    fetchStockNews();
  }, [fetchStockData, fetchUserStocks, fetchStockNews]);

  const onSubmit = async (data: z.infer<typeof stockSchema>) => {
    setIsSubmitting(true);
    try {
      const response = await axios.post<ApiResponse>(
        "/api/investment/create-stock", // Replace with your actual API endpoint
        data
      );

      if (response.data.success) {
        fetchUserStocks();
        fetchStockNews();
        form.reset();
      }

      toast({
        title: "Success",
        description: response.data.message,
      });

      setIsSubmitting(false);
    } catch (error) {
      console.error("Error updating account details:", error);

      const axiosError = error as AxiosError<ApiResponse>;

      let errorMessage =
        axiosError.response?.data.message ||
        "There was a problem creating new stock details. Please try again.";

      toast({
        title: "Adding stock details failed",
        description: errorMessage,
        variant: "destructive",
      });

      setIsSubmitting(false);
    }
  };

  const handleDeleteStock = async (symbol: string, id?: string) => {
    try {
      const response = await axios.delete(
        `/api/investment/delete-stock/${encodeURIComponent(symbol)}`,
        { params: id ? { id } : undefined }
      );
      if (response.data.success) {
        toast({
          title: "Delete Saved Stock",
          description: response.data.message,
          variant: "default",
        });
        fetchUserStocks();
      } else {
        toast({
          title: "Error deleting stock",
          description: response.data.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      toast({
        title: "Error deleting stock",
        description: axiosError.response?.data.message ?? "Please try again.",
        variant: "destructive",
      });
    }
  };

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentNewsItems = stockNews.slice(indexOfFirstItem, indexOfLastItem);

  // Handle page change
  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  return (
    <div>
      <PageHeader
        title="My Investment"
        description="Track the stocks you own, follow news about them and see today's market movers."
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <MarketTrendChart
          investmentData={investmentData}
          notice={
            isSampleData && (
              <p className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-400">
                Live market data is unavailable right now (free API limit or missing key).
                Showing sample data.
              </p>
            )
          }
        />
        <Panel title="Add a stock" description="Save a stock you own to follow its news.">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                name="symbol"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <Label htmlFor="symbol">Stock Symbol</Label>
                    <Input {...field} id="symbol" placeholder="e.g. AAPL" />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="price"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <Label htmlFor="price">Price</Label>
                    <Input
                      {...field}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="e.g. 189.99"
                      // Show an empty box instead of a 0 you have to delete first.
                      value={field.value === 0 ? "" : field.value}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="volume"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <Label htmlFor="volume">Number of shares</Label>
                    <Input
                      {...field}
                      type="number"
                      inputMode="numeric"
                      step="1"
                      placeholder="e.g. 10"
                      // Show an empty box instead of a 0 you have to delete first.
                      value={field.value === 0 ? "" : field.value}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Add stock"
                )}
              </Button>
            </form>
          </Form>
        </Panel>
      </div>

      <Panel className="mt-6" title="News about your stocks" description="Latest headlines for the stocks you've added.">
        {currentNewsItems.length > 0 ? (
          <ul className="divide-y rounded-lg border">
            {currentNewsItems.map((newsItem, index) => (
              <li key={index} className="flex gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-snug text-foreground">{newsItem?.headline}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {timeAgo(newsItem.datetime)}
                    {newsItem?.related ? ` · ${newsItem.related}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="ghost" size="sm" className="-ml-3 text-primary hover:text-primary">
                          Read more
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle className="pr-6 leading-snug">{newsItem?.headline}</DialogTitle>
                          <DialogDescription>
                            {timeAgo(newsItem.datetime)}
                            {newsItem?.related ? ` · ${newsItem.related}` : ""}
                          </DialogDescription>
                        </DialogHeader>
                        <NewsImage
                          src={newsItem?.image}
                          alt={newsItem?.headline || "News image"}
                          className="h-[180px] w-full rounded-md object-cover"
                        />
                        <p className="text-sm leading-relaxed text-foreground/85">{newsItem?.summary}</p>
                        <Button asChild variant="outline" className="w-full sm:w-auto">
                          <a href={newsItem?.url} target="_blank" rel="noopener noreferrer">
                            Read the full story
                          </a>
                        </Button>
                      </DialogContent>
                    </Dialog>
                    <Button asChild variant="ghost" size="sm" className="text-primary hover:text-primary">
                      <a href={newsItem?.url} target="_blank" rel="noopener noreferrer">
                        Source
                      </a>
                    </Button>
                  </div>
                </div>
                <NewsImage
                  src={newsItem?.image}
                  alt={newsItem?.headline || "News image"}
                  className="hidden h-16 w-24 flex-shrink-0 rounded-md object-cover sm:block"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border px-4 py-8 text-center text-sm text-muted-foreground">
            No news yet. Add a stock above to see headlines about it.
          </p>
        )}
        {stockNews.length > itemsPerPage && (
          <Pager
            page={currentPage}
            totalPages={Math.ceil(stockNews.length / itemsPerPage)}
            onPrev={() => handlePageChange(currentPage - 1)}
            onNext={() => handlePageChange(currentPage + 1)}
          />
        )}
      </Panel>

      <Panel className="mt-6" title="Stocks">
        <Tabs defaultValue="topGainers" className="w-full">
          <TabsList className="mb-4 grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
            <TabsTrigger value="topGainers">Top gainers</TabsTrigger>
            <TabsTrigger value="topLosers">Top losers</TabsTrigger>
            <TabsTrigger value="yourStock">Your stocks</TabsTrigger>
          </TabsList>
          <p className="sm:hidden text-xs text-muted-foreground pb-2">
            Swipe the table sideways to see more columns.
          </p>
          <TabsContent value="topGainers">
            <MarketTable rows={investmentData?.topGainers} loading={loading} />
          </TabsContent>
          <TabsContent value="topLosers">
            <MarketTable rows={investmentData?.topLosers} loading={loading} />
          </TabsContent>
          <TabsContent value="yourStock">
            <div className={tableStyles.wrapper}>
              <table className={`${tableStyles.table} min-w-[420px]`}>
                <thead className={tableStyles.head}>
                  <tr>
                    <th scope="col" className={tableStyles.th}>Symbol</th>
                    <th scope="col" className={tableStyles.th}>Price</th>
                    <th scope="col" className={tableStyles.th}>Shares</th>
                    <th scope="col" className={`${tableStyles.th} text-right`}>Delete</th>
                  </tr>
                </thead>
                <tbody>
                    {userStocks?.stocks?.length > 0 ? (
                      userStocks?.stocks?.map((stock: any, index: number) => (
                        <tr key={stock?._id} className={tableStyles.row}>
                          <td className={`${tableStyles.td} font-medium text-foreground`}>{stock?.symbol}</td>
                          <td className={tableStyles.td}>${stock?.price}</td>
                          <td className={tableStyles.td}>{Number(stock?.volume || 0).toLocaleString()}</td>
                          <td className={`${tableStyles.td} py-1.5 text-right`}>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="destructive-ghost" size="icon" aria-label={`Delete ${stock?.symbol}`}>
                                  <RiDeleteBin6Line size={18} />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md text-left">
                                <AlertDialogHeader>
                                  <AlertDialogTitle className="text-xl">
                                    Delete this stock?
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This action cannot be undone. Your saved
                                    details for this stock will be removed.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter className="gap-2">
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    className={buttonVariants({ variant: "destructive" })}
                                    onClick={() =>
                                      handleDeleteStock(stock?.symbol, stock?._id)
                                    }
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className={tableStyles.empty}>
                          You haven&apos;t added any stocks yet. Use &quot;Add a stock&quot; above.
                        </td>
                      </tr>
                    )}
                  </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </Panel>
    </div>
  );
};

export default MyInvestment;