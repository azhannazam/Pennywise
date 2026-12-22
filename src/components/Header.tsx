"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MdOutlineFeaturedPlayList, MdOutlineNotificationsActive } from "react-icons/md";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./ui/sheet";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { sidebarLinks } from "@/constants";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { User2, CreditCard, Settings, Keyboard, LogOut, Menu } from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import axios, { AxiosError } from "axios";
import { ApiResponse } from "@/types/ApiResponse";
import { useToast } from "./ui/use-toast";

const Header = () => {
  const pathname = usePathname();
  const [userDetails, setUserDetails] = useState<any>({});
  const [userNotifications, setUserNotifications] = useState<any>({});
  const [userData, setUserData] = useState<any[]>([]);

  const { toast } = useToast();
  const { data: session } = useSession();

  const handleSignOut = async () => {
    await signOut({
      callbackUrl: "/sign-in", // Specify the login page URL
      redirect: true,
    });
  };

  const fetchUserDetails = useCallback(async () => {
    try {
      const response = await axios.get<ApiResponse>("/api/user");
      if (response.data.success) {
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
  }, [toast]);

  const fetchUserNotifications = useCallback(async () => {
    try {
      const response = await axios.get<ApiResponse>("/api/notifications");
      if (response.data.success) {
        setUserNotifications(response.data.data);
      } else {
        console.log(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching user notifications";
    }
  }, []);

  const fetchUserData = useCallback(async () => {
    try {
      const response = await axios.get<any>(
        "/api/dashboard-data/user-features"
      );
      if (response.data.success) {
        setUserData(response.data.data);
      } else {
        console.log(response.data.message);
      }
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      let errorMessage =
        axiosError.response?.data.message ??
        "Error while fetching user notifications";
    }
  }, []);

  useEffect(() => {
    if (session) {
      fetchUserDetails();
      fetchUserNotifications();
      fetchUserData();
    }
  }, [session, fetchUserDetails, fetchUserNotifications, fetchUserData]);

  return (
    <div>
      {/* Header */}
      <header className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-gray-950 px-3 py-3 sm:p-4 border-b">
        {/* Left side: Logo and name */}
        <Link href="/" className="flex items-center space-x-3 min-w-0">
          <Image
            src="/pennywise-logo.png" // Make sure this file is in the /public folder
            width={48}
            height={48}
            alt="Pennywise logo"
            className="h-10 w-10 sm:h-12 sm:w-12"
          />
          <h1 className="text-gray-600 dark:text-gray-200 text-xl font-bold">
           Pennywise
          </h1>
        </Link>

        {/* Notifications, account menu, and the page menu on small screens */}
        <div className="flex items-center shrink-0">
          <Popover>
            <PopoverTrigger asChild>
              <button className="mr-3">
                <MdOutlineNotificationsActive size={30} />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-80 max-w-[calc(100vw-1.5rem)] max-h-[70vh] overflow-y-auto">
              <div className="grid gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium leading-none">Notifications</h4>
                  <p className="text-sm text-muted-foreground">
                    See all notifications here
                  </p>
                </div>
                <div className="grid gap-2 text-sm">
                  {userNotifications?.categories?.length > 0 ? (
                    userNotifications.categories.map((notifciation: any) => (
                      <div
                        key={notifciation?._id}
                        className="pt-1 pb-4 border-b border-slate-400"
                      >
                        <p>Budget limit of {notifciation?.name} been reached</p>
                        <div className="flex justify-between">
                          <span>${notifciation?.spent} spent</span>
                          <span className="pr-8">
                            ${notifciation?.limit} budget
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="pt-1 pb-4 border-b border-slate-400">
                      No notifications Available on budget
                    </div>
                  )}
                  {userData.length > 0 &&
                    userData.map((data, index) =>
                      data.flag === false ? (
                        <Link
                          href={data?.route}
                          key={index}
                          className="pt-1 pb-4 border-b border-slate-400"
                        >
                          Add new {data.name} details
                        </Link>
                      ) : (
                        ""
                      )
                    )}
                </div>
              </div>
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden border-2 border-blue-500 shadow-lg">
                <Image
                  src={userDetails?.avatar || "/ava1.webp"} // replace with your image path
                  alt="User Avatar"
                  width={64}
                  height={64}
                  className="w-10 h-10 sm:w-12 sm:h-12 object-cover"
                />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <User2 className="mr-2 h-4 w-4" />
                  <Link className="cursor-pointer" href="/my-profile">Profile</Link>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <MdOutlineFeaturedPlayList className="mr-2 h-4 w-4" />
                  <Link className="cursor-pointer" href="/my-feedback">AI Feedback</Link>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut}>
                <LogOut className="mr-2 h-4 w-4 cursor-pointer" />
                <span className="cursor-pointer">Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Sheet>
            <SheetTrigger asChild>
              <button
                className="lg:hidden ml-2 p-2 rounded-lg text-gray-700 dark:text-gray-100 hover:bg-slate-200 dark:hover:bg-slate-700"
                aria-label="Open menu"
              >
                <Menu className="h-7 w-7" />
              </button>
            </SheetTrigger>
            <SheetContent className="w-72 max-w-[85vw] p-4 dark:text-gray-100 bg-slate-100 dark:bg-gray-950 text-gray-800">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <nav className="space-y-1.5 mt-4">
                {sidebarLinks.map((item) => {
                  const isActive =
                    pathname === item.route ||
                    pathname.startsWith(`${item.route}/`);

                  return (
                    // SheetClose: tapping a link also closes the menu.
                    <SheetClose asChild key={item.label}>
                    <Link
                      href={item.route}
                      className={cn(
                        "flex items-center p-3 rounded-lg space-x-4 transition-colors duration-200",
                        {
                          "bg-primary/15 text-primary ring-1 ring-inset ring-primary/30": isActive,
                  "text-muted-foreground hover:bg-muted hover:text-foreground": !isActive,
                        }
                      )}
                    >
                      <div className="relative w-6 h-6">
                        <Image
                          src={item.imgURL}
                          alt={item.label}
                          fill
                          sizes="24px"
                          className="transition-all duration-200"
                        />
                      </div>
                      <p
                        className="text-sm font-medium"
                      >
                        {item.label}
                      </p>
                    </Link>
                    </SheetClose>
                  );
                })}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>
    </div>
  );
};

export default Header;
