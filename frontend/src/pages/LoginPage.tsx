import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useLocation, useNavigate } from "react-router-dom";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Button, Input } from "@/components/ui";
import { useAuth } from "@/auth/hooks/useAuth";
import { AuthLayout } from "@/layouts/AuthLayout";

const loginSchema = z.object({
  email: z.email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface LoginLocationState {
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setApiError("");

    try {
      await login(values);

      const state = location.state as LoginLocationState | null;
      const from = state?.from;

      const destination =
        from?.pathname &&
        from.pathname.startsWith("/") &&
        !from.pathname.startsWith("//") &&
        from.pathname !== "/login"
          ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
          : "/dashboard";

      navigate(destination, { replace: true });
    } catch (error) {
      setApiError(
        getApiErrorMessage(
          error,
          "Unable to sign in. Please check your credentials.",
        ),
      );
    }
  }

  return (
    <AuthLayout>
      <div className="mb-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">
          Welcome back
        </p>

        <h2 className="text-3xl font-semibold text-text-primary">
          Sign in to your account
        </h2>

        <p className="mt-2 text-sm leading-6 text-text-secondary">
          Enter your church account credentials to continue.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {apiError && (
          <div
            role="alert"
            className="rounded-lg border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
          >
            {apiError}
          </div>
        )}

        <Input
          label="Email address"
          type="email"
          placeholder="Enter your email"
          autoComplete="username"
          required
          disabled={isSubmitting}
          error={errors.email?.message}
          {...register("email")}
        />

        <div className="space-y-2">
          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              error={errors.password?.message}
              {...register("password")}
              className="pr-12"
            />

            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              disabled={isSubmitting}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-3 top-9 rounded p-1 text-text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </div>

        <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="mt-8 text-center text-xs leading-5 text-text-secondary">
        This system is restricted to authorised Taunggyi City Church personnel.
      </p>
    </AuthLayout>
  );
}
