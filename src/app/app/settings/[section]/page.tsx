import { SettingsWorkspace } from "@/features/settings/settings-workspace";

export default async function SettingsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return <SettingsWorkspace section={section} />;
}
