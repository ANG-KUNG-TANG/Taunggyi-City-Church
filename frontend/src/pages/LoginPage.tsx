import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useLocation, useNavigate } from "react-router-dom";

import {
  useSharedLabels,
  loginErrorMessage,
  loginValidationMessage,
} from "@/i18n/sharedLabels";
import { Button, Input } from "@/components/ui";
import { useAuth } from "@/auth/hooks/useAuth";
import { useLanguage } from "@/i18n/useLanguage";
import { AuthLayout } from "@/layouts/AuthLayout";
import { TurnstileChallenge } from "@/auth/TurnstileChallenge";

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

const loginSchema = z.object({
  email: z.email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface LoginLocationState {
  passwordChanged?: boolean;
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

export function LoginPage() {
  const { labels: l } = useSharedLabels();
  const { translations: t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [challengeAttempt, setChallengeAttempt] = useState(0);
  const [apiError, setApiError] = useState<{ error: unknown } | null>(null);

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
    setApiError(null);
    if (turnstileSiteKey && !challengeToken) return;

    try {
      await login(
        turnstileSiteKey
          ? { ...values, turnstile_token: challengeToken }
          : values,
      );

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
      setApiError({ error });
      setChallengeToken("");
      setChallengeAttempt((value) => value + 1);
    }
  }

  return (
    <AuthLayout>
      <div className="mb-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">
          {l.welcomeBack}
        </p>

        <h1 className="text-3xl font-semibold text-text-primary">
          {l.signInHeading}
        </h1>

        <p className="mt-2 text-sm leading-6 text-text-secondary">
          {l.signInDescription}
        </p>
      </div>

      {(location.state as LoginLocationState | null)?.passwordChanged ===
        true && (
        <output className="mb-4 block rounded-lg border border-border bg-sage p-3 text-sm text-primary">
          {t.passwordSecurity.changed}
        </output>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {apiError && (
          <div
            role="alert"
            className="rounded-lg border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
          >
            {loginErrorMessage(apiError.error, l)}
          </div>
        )}

        <Input
          label={l.emailAddress}
          type="email"
          placeholder={l.enterEmail}
          autoComplete="username"
          required
          disabled={isSubmitting}
          error={loginValidationMessage(errors.email?.message, l)}
          {...register("email")}
        />

        <div className="space-y-2">
          <div className="relative">
            <Input
              label={l.password}
              type={showPassword ? "text" : "password"}
              placeholder={l.enterPassword}
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              error={loginValidationMessage(errors.password?.message, l)}
              {...register("password")}
              className="pr-12"
            />

            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              disabled={isSubmitting}
              aria-label={showPassword ? l.hidePassword : l.showPassword}
              aria-pressed={showPassword}
              className="absolute right-3 top-9 rounded p-1 text-text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </div>

        {turnstileSiteKey && (
          <TurnstileChallenge
            key={challengeAttempt}
            siteKey={turnstileSiteKey}
            onToken={setChallengeToken}
            label={l.securityVerification}
            errorLabel={l.securityUnavailable}
            retryLabel={l.retry}
          />
        )}
        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          disabled={Boolean(turnstileSiteKey && !challengeToken)}
        >
          {isSubmitting ? l.signingIn : l.signIn}
        </Button>
      </form>

      <p className="mt-8 text-center text-xs leading-5 text-text-secondary">
        {l.restricted}
      </p>
    </AuthLayout>
  );
}
