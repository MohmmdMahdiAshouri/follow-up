import { SubscriptionWorkspace } from "@/features/subscriptions/subscription-workspace";

export default async function SubscriptionTabPage({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  return <SubscriptionWorkspace tab={tab} />;
}
