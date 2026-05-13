"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { signUpAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ActionResult } from "@/lib/validation/auth";

const initial: ActionResult = { ok: true };

export function SignUpForm() {
  const t = useTranslations("auth.signUp");
  const tCommon = useTranslations("common");
  const [state, action, pending] = useActionState(signUpAction, initial);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-(--color-muted-foreground)">{t("subtitle")}</p>
      </header>
      <form action={action} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span>{t("emailLabel")}</span>
          <Input type="email" name="email" autoComplete="email" required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span>{t("passwordLabel")}</span>
          <Input
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        {!state.ok && state.message && (
          <p className="text-sm text-(--color-destructive)">{state.message}</p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? tCommon("loading") : t("submit")}
        </Button>
      </form>
      <p className="text-sm">
        {t("haveAccount")}{" "}
        <Link href="/sign-in" className="font-medium hover:underline">
          {t("signInLink")}
        </Link>
      </p>
    </div>
  );
}
