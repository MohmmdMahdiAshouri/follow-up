import { TableSkeleton } from "@/components/skeletons";

export default function PatientsLoading() {
  return <TableSkeleton rows={8} cols={7} />;
}
