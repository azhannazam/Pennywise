"use client";

import { AuthShell, GoogleButton, OrDivider } from "@/components/auth/AuthShell";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { signInSchema } from "@/schemas/signInSchema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

// Where to go after signing in. Only same-site paths are allowed. The value is parsed
// the same way the browser will resolve it, and anything that ends up on another
// origin (e.g. "//evil.com", "/\\evil.com", "https://evil.com") falls back to "/".
const safeCallback = (value: string | null): string => {
  if (!value || typeof window === "undefined") return "/";
  // Control characters (tabs, newlines) are stripped by URL parsers: reject them outright.
  if (/[\u0000-\u001F\u007F\\]/.test(value) || !value.startsWith("/")) return "/";
  try {
    const url = new URL(value, window.location.origin);
    // Also reject paths that normalise to "//host" (e.g. "/..//evil.com").
    if (url.origin !== window.location.origin || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
};

function SignInForm() {
  const router = useRouter();
  const rawCallback = useSearchParams().get("callbackUrl");
  const [loading, setLoading] = useState<boolean>(false);
  const { toast } = useToast();
  const form = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  const onSubmit = async (data: z.infer<typeof signInSchema>) => {
    setLoading(true);
    const result = await signIn("credentials", {
      redirect: false,
      identifier: data.identifier,
      password: data.password,
    });

    if (result?.error) {
      if (result.error === "CredentialsSignin") {
        toast({
          title: "Login Failed",
          description: "Incorrect username or password",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: result.error,
          variant: "destructive",
        });
      }
    }

    setLoading(false);
    if (result?.ok && !result.error) {
      router.replace(safeCallback(rawCallback));
      router.refresh();
    }
  };

  const handleGoogleSignIn = async () => {
    await signIn("google", {
      callbackUrl: safeCallback(rawCallback),
      redirect: true,
    });
  };

  const errors = form.formState.errors;

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to see your budgets, expenses and savings."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/sign-up" className="font-medium text-primary hover:underline">
            Sign up
          </Link>
        </>
      }
    >
      <GoogleButton onClick={handleGoogleSignIn} />
      <OrDivider />
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="identifier">Email or username</Label>
          <Input
            id="identifier"
            autoComplete="username"
            placeholder="you@example.com"
            aria-invalid={!!errors.identifier}
            {...form.register("identifier")}
          />
          {errors.identifier && <p className="text-sm text-red-500">{errors.identifier.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Your password"
            aria-invalid={!!errors.password}
            {...form.register("password")}
          />
          {errors.password && <p className="text-sm text-red-500">{errors.password.message}</p>}
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}

// useSearchParams needs a Suspense boundary so the page can still be prerendered.
export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}