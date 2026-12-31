"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { apiGet, apiPut } from "@/lib/api-client";
import type { SmsProviderConfig } from "@/types/domain";

export default function SmsProvidersPage() {
  const [provider, setProvider] = useState<SmsProviderConfig | null>(null);
  const [providerKey, setProviderKey] = useState<SmsProviderConfig["providerKey"]>("sandbox");
  const [senderNumber, setSenderNumber] = useState("10004346");
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    void apiGet<{ provider: SmsProviderConfig }>("/api/communications/providers").then((res) => {
      setProvider(res.data.provider);
      setProviderKey(res.data.provider.providerKey);
      setSenderNumber(res.data.provider.senderNumber);
    });
  }, []);

  const save = async (testConnection: boolean) => {
    const names: Record<string, string> = {
      sandbox: "شبیه‌ساز داخلی (Sandbox)",
      kavenegar: "کاوه‌نگار (شبیه‌سازی)",
      melipayamak: "ملی‌پیامک (شبیه‌سازی)",
      farazsms: "فراز اس‌ام‌اس (شبیه‌سازی)",
      ghasedak: "قاصدک (شبیه‌سازی)",
    };
    const res = await apiPut<{ provider: SmsProviderConfig; testResult: { message: string } | null }>("/api/communications/providers", {
      providerKey,
      providerName: names[providerKey] ?? providerKey,
      senderNumber,
      apiKeyPlaceholder: apiKey || provider?.apiKeyPlaceholder || "demo_sandbox",
      testConnection,
    });
    setProvider(res.data.provider);
    setApiKey("");
    toast.success(res.data.testResult?.message ?? "تنظیمات درگاه پیامک ذخیره شد (کلید واقعی ذخیره نمی‌شود)");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        title="تنظیمات ارائه‌دهنده پیامک"
        description="اتصال واقعی به پنل پیامک در نسخه فعلی غیرفعال است و کلیدها صرفاً به‌صورت ماسک‌شده نمایش داده می‌شوند."
        breadcrumbs={[{ label: "ارتباطات", href: "/app/communications" }, { label: "ارائه‌دهنده پیامک" }]}
      />
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>پیکربندی درگاه</CardTitle>
            <Badge variant={provider?.connectionStatus === "connected" ? "success" : "muted"}>
              {provider?.connectionStatus === "connected" ? "متصل (شبیه‌ساز)" : "قطع"}
            </Badge>
          </div>
          <CardDescription>شماره فرستنده و ارائه‌دهنده را برای شبیه‌سازی انتخاب کنید.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>ارائه‌دهنده</Label>
            <select className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={providerKey} onChange={(e) => setProviderKey(e.target.value as SmsProviderConfig["providerKey"])}>
              <option value="sandbox">شبیه‌ساز داخلی (Sandbox)</option>
              <option value="kavenegar">کاوه‌نگار</option>
              <option value="melipayamak">ملی‌پیامک</option>
              <option value="farazsms">فراز اس‌ام‌اس</option>
              <option value="ghasedak">قاصدک</option>
            </select>
          </div>
          <div className="space-y-1"><Label>شماره خط ارسال‌کننده</Label><Input dir="ltr" value={senderNumber} onChange={(e) => setSenderNumber(e.target.value)} /></div>
          <div className="space-y-1"><Label>کلید API (نمایشی / ماسک‌شده)</Label><Input type="password" dir="ltr" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={provider?.apiKeyPlaceholder || "هر مقدار نمایشی..."} /></div>
          <div className="flex gap-2">
            <Button onClick={() => void save(false)}>ذخیره تنظیمات</Button>
            <Button variant="outline" onClick={() => void save(true)}>تست اتصال (شبیه‌ساز)</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
