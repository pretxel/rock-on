"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { requestResetAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ActionResult } from "@/lib/validation/auth";

const initial: ActionResult = { ok: true };

export function ResetRequestForm() {
  const t = useTranslations("auth.reset");
  const tCommon = useTranslations("common");
  const [state, action, pending] = useActionState(requestResetAction, initial);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">{t("requestTitle")}</h1>
        <p className="text-sm text-(--color-muted-foreground)">{t("requestSubtitle")}</p>
      </header>
      <form action={action} className="flex flex-col gap-3">
        <Input type="email" name="email" placeholder="you@example.com" required />
        <Button type="submit" disabled={pending}>
          {pending ? tCommon("loading") : t("requestSubmit")}
        </Button>
        {state.ok && !pending && <p className="text-sm">{t("requestSent")}</p>}
      </form>
    </div>
  );
}
