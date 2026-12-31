import { ClinicShell } from "@/components/layout/clinic-shell";

export default function ClinicAppLayout({ children }: { children: React.ReactNode }) {
  return <ClinicShell>{children}</ClinicShell>;
}
