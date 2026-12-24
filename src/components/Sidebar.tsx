"use client";

import { sidebarLinks } from "@/constants";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";


const Sidebar = () => {
  const pathname = usePathname();

  

  return (
    <aside className="hidden h-full lg:block shrink-0 bg-background border-r p-4 w-64">
      <nav className="space-y-1.5">
        {sidebarLinks.map((item) => {
          const isActive =
            pathname === item.route || pathname.startsWith(`${item.route}/`);

          return (
            <Link
              href={item.route}
              key={item.label}
              className={cn(
                "flex items-center p-3 rounded-lg space-x-4 transition-colors duration-200",
                {
                  "bg-primary/15 text-primary ring-1 ring-inset ring-primary/30": isActive,
                  "text-muted-foreground hover:bg-muted hover:text-foreground": !isActive,
                }
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <p
                className="text-sm font-medium"
              >
                {item.label}
              </p>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
};

export default Sidebar;
