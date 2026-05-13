"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { sendMagicLinkAction, signInAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ActionResult } from "@/lib/validation/auth";

const initial: ActionResult = { ok: true };

type Tab = "password" | "magic";

export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("auth.signIn");
  const tCommon = useTranslations("common");
  const [tab, setTab] = useState<Tab>("password");

  const [passwordState, passwordAction, passwordPending] = useActionState(signInAction, initial);
  const [magicState, magicAction, magicPending] = useActionState(sendMagicLinkAction, initial);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-(--color-muted-foreground)">{t("subtitle")}</p>
      </header>

      <div className="flex gap-1 rounded-md border border-(--color-border) bg-(--color-card) p-1">
        <button
          type="button"
          onClick={() => setTab("password")}
          className={`flex-1 rounded px-3 py-1.5 text-sm transition ${
            tab === "password"
              ? "bg-(--color-secondary) text-(--color-secondary-foreground)"
              : "text-(--color-muted-foreground) hover:text-(--color-foreground)"
          }`}
        >
          {t("passwordTab")}
        </button>
        <button
          type="button"
          onClick={() => setTab("magic")}
          className={`flex-1 rounded px-3 py-1.5 text-sm transition ${
            tab === "magic"
              ? "bg-(--color-secondary) text-(--color-secondary-foreground)"
              : "text-(--color-muted-foreground) hover:text-(--color-foreground)"
          }`}
        >
          {t("magicTab")}
        </button>
      </div>

      {tab === "password" ? (
        <form action={passwordAction} className="flex flex-col gap-3">
          <input type="hidden" name="next" value={next ?? "/"} />
          <label className="flex flex-col gap-1 text-sm">
            <span>{t("emailLabel")}</span>
            <Input type="email" name="email" autoComplete="email" required />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>{t("passwordLabel")}</span>
            <Input type="password" name="password" autoComplete="current-password" required />
          </label>
          {!passwordState.ok && (
            <p className="text-sm text-(--color-destructive)">{t("invalid")}</p>
          )}
          <Button type="submit" disabled={passwordPending}>
            {passwordPending ? tCommon("loading") : t("submit")}
          </Button>
        </form>
      ) : (
        <form action={magicAction} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span>{t("emailLabel")}</span>
            <Input type="email" name="email" autoComplete="email" required />
          </label>
          <Button type="submit" disabled={magicPending}>
            {magicPending ? tCommon("loading") : t("magicSubmit")}
          </Button>
          {magicState.ok && magicPending === false && magicState.data === undefined && (
            <p className="text-sm text-(--color-muted-foreground)">{t("magicSent")}</p>
          )}
        </form>
      )}

      <div className="flex justify-between text-sm">
        <Link href="/reset-password" className="text-(--color-muted-foreground) hover:underline">
          {t("forgot")}
        </Link>
        <span>
          {t("noAccount")}{" "}
          <Link href="/sign-up" className="font-medium hover:underline">
            {t("createOne")}
          </Link>
        </span>
      </div>
    </div>
  );
}
