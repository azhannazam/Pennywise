import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import { getServerSession } from "next-auth";
import { authOptions } from "../api/auth/[...nextauth]/options";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { CurrencyProvider } from "@/context/CurrencyContext";

// The user's chosen currency, so amounts show the right symbol from the first render.
async function readCurrency(userId?: string): Promise<string | undefined> {
  if (!userId || !mongoose.isValidObjectId(userId)) return undefined;
  try {
    await dbConnect();
    const user = await UserModel.findById(userId).select("currency").lean();
    return user?.currency;
  } catch {
    return undefined; // fall back to the default currency rather than failing the page
  }
}



export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);

  if (!session) {
    // If there’s no session, redirect to the sign-in page
    redirect("/sign-in");
  }

  const currency = await readCurrency(session.user?._id);

  return (
    <CurrencyProvider initialCurrency={currency}>
    <div className="flex flex-col h-screen">
      {/* Header */}
      <Header />

      <div className="flex flex-grow  lg:items-start">
        {/* Main content area */}
        <Sidebar />
        {/* min-w-0 lets wide content (tables) scroll inside the page instead of
            pushing the whole page wider than a phone screen. */}
        <main className="w-full min-w-0">
          {/* Every page gets the same outer spacing and maximum width here,
              so pages don't set their own margins. */}
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>
    </div>
    </CurrencyProvider>
  );
}