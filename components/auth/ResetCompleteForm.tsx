"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { completeResetAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ActionResult } from "@/lib/validation/auth";

const initial: ActionResult = { ok: true };

export function ResetCompleteForm() {
  const t = useTranslations("auth.reset");
  const tCommon = useTranslations("common");
  const [state, action, pending] = useActionState(completeResetAction, initial);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">{t("completeTitle")}</h1>
      <form action={action} className="flex flex-col gap-3">
        <Input
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        {!state.ok && state.message && (
          <p className="text-sm text-(--color-destructive)">{state.message}</p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? tCommon("loading") : t("completeSubmit")}
        </Button>
      </form>
    </div>
  );
}
