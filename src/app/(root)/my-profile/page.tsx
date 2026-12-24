"use client";

import { Button } from "@/components/ui/button";
import { FiEdit3 } from "react-icons/fi";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCurrency } from "@/context/CurrencyContext";
import { CURRENCIES, DEFAULT_CURRENCY, isCurrencyCode } from "@/lib/currency";
import { money } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/layout/Page";
import { useToast } from "@/components/ui/use-toast";
import { accountSchema } from "@/schemas/accountSchema";
import { ApiResponse } from "@/types/ApiResponse";
import { zodResolver } from "@hookform/resolvers/zod";
import axios, { AxiosError } from "axios";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Edit, Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { User } from "next-auth";
import { passwordSchema } from "@/schemas/passwordSchema";
import Image from "next/image";

const MyProfile = () => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [userDetails, setUserDetails] = useState<any>({});
  const { data: session, update } = useSession();
  const user: User = session?.user;

  const form = useForm<z.infer<typeof accountSchema>>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      fullName: "",
      username: "",
      monthlySalary: 1,
      currency: DEFAULT_CURRENCY,
    },
  });
  const { setCurrency } = useCurrency();

  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
    },
  });

  const fetchUserDetails = useCallback(async () => {
    try {
      const response = await axios.get<ApiResponse>("/api/user");
      if (response.data.success) {
        const details = response.data.data as {
          fullName?: string;
          username?: string;
          monthlySalary?: number;
          currency?: string;
        };
        // Only put the editable fields into the form.
        form.reset({
          fullName: details.fullName ?? "",
          username: details.username ?? "",
          monthlySalary: details.monthlySalary ?? 0,
          currency: isCurrencyCode(details.currency) ? details.currency : DEFAULT_CURRENCY,
        });
        setUserDetails(response.data.data);
      } else {
        console.log(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching user details";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  }, [form, toast]);

  useEffect(() => {
    if (session) {
      fetchUserDetails();
    }
  }, [session, fetchUserDetails]);

  const onSubmit = async (data: z.infer<typeof accountSchema>) => {
    setIsSubmitting(true);
    try {
      const response = await axios.put<ApiResponse>(
        "/api/user/update-profile", // Replace with your actual API endpoint
        data
      );

      toast({
        title: "Success",
        description: response.data.message,
      });

      // Every amount in the app switches to the new currency straight away.
      setCurrency(data.currency);

      // Refresh the login session so the new username shows everywhere straight away.
      if (data.username && data.username !== session?.user?.username) {
        await update();
      }

      setIsSubmitting(false);
    } catch (error) {
      console.error("Error updating account details:", error);

      const axiosError = error as AxiosError<ApiResponse>;

      let errorMessage =
        axiosError.response?.data.message ||
        "There was a problem updating your account. Please try again.";

      toast({
        title: "Update Failed",
        description: errorMessage,
        variant: "destructive",
      });

      setIsSubmitting(false);
    }
  };

  const onPasswordSubmit = async (data: z.infer<typeof passwordSchema>) => {
    setIsSubmitting(true);
    try {
      const response = await axios.put<ApiResponse>(
        "/api/user/change-password", // Replace with your actual API endpoint
        data
      );

      toast({
        title: "Success",
        description: response.data.message,
      });
      passwordForm.reset();

      setIsSubmitting(false);
    } catch (error) {
      console.error("Error changing password:", error);

      const axiosError = error as AxiosError<ApiResponse>;

      let errorMessage =
        axiosError.response?.data.message ||
        "There was a problem changing your password. Please try again.";

      toast({
        title: "Change Password Failed",
        description: errorMessage,
        variant: "destructive",
      });

      setIsSubmitting(false);
    }
  };

  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("image", file);

    try {
      const response = await axios.put<ApiResponse>(
        "/api/user/change-avatar", // Replace with your actual API endpoint
        formData
      );

      if (response.data.success) {
        fetchUserDetails();
        toast({
          title: "Success",
          description: response.data.message,
          variant: "default",
        });
      } else {
        toast({
          title: "Update Failed",
          description: response.data.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ||
        "There was a problem updating your profile picture. Please try again.";

      toast({
        title: "Update Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  return (
    <div>
      <PageHeader
        title="My Profile"
        description="Update your details, salary, currency and password."
      />
      <Tabs defaultValue="account" className="w-full max-w-2xl">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="password">Password</TabsTrigger>
        </TabsList>
        <TabsContent value="account">
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg">Account</CardTitle>
              <CardDescription>
                Make changes to your account here. Click save when you are done.
              </CardDescription>
              <div className="relative mx-auto mt-2 h-24 w-24">
                <Image
                  src={userDetails?.avatar || "/avatar-default.svg"}
                  alt="User Avatar"
                  width={64}
                  height={64}
                  className="w-24 h-24 object-cover rounded-full"
                />
                {/* The file input is visually hidden but still reachable with Tab;
                    the round label shows a focus ring when it has focus. */}
                <input
                  type="file"
                  id="avatarUpload"
                  className="peer sr-only"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  aria-label="Change profile picture"
                  onChange={onAvatarChange}
                />
                <label
                  htmlFor="avatarUpload"
                  title="Change profile picture"
                  className="absolute bottom-0 right-0 cursor-pointer rounded-full border bg-primary p-2 text-primary-foreground shadow hover:bg-primary/90 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background"
                >
                  <Edit className="w-4 h-4" />
                </label>
              </div>
            </CardHeader>

            <CardContent className="space-y-2 p-4 pt-0 sm:p-6 sm:pt-0">
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-6"
                >
                  <FormField
                    name="fullName"
                    control={form.control}
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="fullName">Full Name</Label>
                        <Input {...field} />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    name="username"
                    control={form.control}
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="username">Username</Label>
                        <Input {...field} />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    name="monthlySalary"
                    control={form.control}
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="monthlySalary">Monthly Salary</Label>
                        <NumberInput
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          inputMode="decimal"
                          step="0.01"
                          placeholder="e.g. 3000"
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    name="currency"
                    control={form.control}
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="currency">Currency</Label>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="currency" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CURRENCIES.map((c) => (
                              <SelectItem key={c.code} value={c.code}>
                                {c.code} – {c.label} ({money(1234.5, c.code)})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Changes how amounts are shown. Amounts you have entered are not converted.
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Please wait
                      </>
                    ) : (
                      "Save changes"
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="password">
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg">Password</CardTitle>
              <CardDescription>
                Change your password here.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 p-4 pt-0 sm:p-6 sm:pt-0">
              <Form {...passwordForm}>
                <form
                  onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
                  className="space-y-6"
                >
                  <FormField
                    name="currentPassword"
                    control={passwordForm.control}
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="current">Current password</Label>
                        <Input
                          {...field}
                          id="current"
                          type="password"
                          autoComplete="current-password"
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    name="newPassword"
                    control={passwordForm.control}
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="new">New password</Label>
                        <Input
                          {...field}
                          id="new"
                          type="password"
                          autoComplete="new-password"
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Please wait
                      </>
                    ) : (
                      "Save password"
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default MyProfile;