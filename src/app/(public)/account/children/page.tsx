import type { Metadata } from "next";
import { requireUser } from "@/features/authentication/server";
import { ChildrenManager } from "@/features/parents";
import { getMyChildren } from "@/features/parents/server";
import { getMessages } from "@/i18n";
import { todayIsoDate } from "@/utils/format";

export const metadata: Metadata = { title: getMessages().account.children.title };

export default async function ChildrenPage() {
  const t = getMessages().account.children;
  await requireUser({ roles: ["parent"], next: "/account/children" });
  const children = await getMyChildren();

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="text-ink-muted">{t.subtitle}</p>
      </header>
      <ChildrenManager items={children} today={todayIsoDate()} />
    </div>
  );
}
