import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Pages anyone can open, logged in or not.
const PUBLIC_PAGES = ["/home"];
// Pages only for logged-out users (a logged-in user is sent to the dashboard).
const AUTH_PAGES = ["/sign-in", "/sign-up"];

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (PUBLIC_PAGES.includes(path) || path.startsWith("/verify/")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (AUTH_PAGES.includes(path)) {
    return token
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }

  if (!token) {
    // Logged-out visitors land on the public landing page instead of a login wall.
    if (path === "/") {
      return NextResponse.redirect(new URL("/home", request.url));
    }
    // Remember where the user was going, so sign-in can send them back there.
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("callbackUrl", path + request.nextUrl.search);
    return NextResponse.redirect(signIn);
  }

  return NextResponse.next();
}

export const config = {
  // Skip API routes, Next.js internals and any file with an extension
  // (images, icons, csv...) served from /public.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.[^/]+$).*)"],
};
