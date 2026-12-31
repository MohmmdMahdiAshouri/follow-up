"use client";

import Link from "next/link";
import { History, MessageSquareText, Server } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";

export default function CommunicationsIndexPage() {
  const cards = [
    { href: "/app/communications/templates", icon: MessageSquareText, title: "قالب پیام‌ها", desc: "ایجاد، ویرایش، پیش‌نمایش و اعتبارسنجی متغیرهای پیامک." },
    { href: "/app/communications/history", icon: History, title: "تاریخچه ارتباطات", desc: "پیامک‌های شبیه‌سازی‌شده، وضعیت تحویل و تماس‌های تلفنی ثبت‌شده." },
    { href: "/app/communications/providers", icon: Server, title: "ارائه‌دهنده پیامک", desc: "پیکربندی درگاه و تست اتصال (در حالت Sandbox بدون کلید واقعی)." },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="ارتباطات و پیامک"
        description="ارسال پیامک یا تحویل آن (Delivered) به معنای تماس موفق با بیمار نیست؛ نتیجه ارتباط جداگانه ثبت می‌شود."
        breadcrumbs={[{ label: "داشبورد", href: "/app/dashboard" }, { label: "ارتباطات" }]}
      />
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.href} href={c.href}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader>
                  <Icon className="mb-2 h-5 w-5 text-primary" />
                  <CardTitle className="text-sm">{c.title}</CardTitle>
                  <CardDescription>{c.desc}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
