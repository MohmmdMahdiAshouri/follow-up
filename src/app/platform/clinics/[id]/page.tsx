import { PlatformWorkspace } from "@/features/platform/platform-workspace";

export default async function PlatformClinicDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlatformWorkspace section="clinic-detail" clinicId={id} />;
}
