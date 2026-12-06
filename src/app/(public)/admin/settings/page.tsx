import type { Metadata } from "next";
import { AdminPageHeader, SettingsForm } from "@/features/administration";
import { getAdminSettingsForm } from "@/features/administration/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.settings.title };

export default async function AdminSettingsPage() {
  const s = getMessages().admin.settings;
  const values = await getAdminSettingsForm();
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={s.title} subtitle={s.subtitle} />
      <SettingsForm values={values} />
    </div>
  );
}
