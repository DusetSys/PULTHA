import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Music2 } from "lucide-react";

export default function CapCutAccountsPage() {
  return (
    <DashboardLayout title="Contas CapCut">
      <MultiAccountManager platform="capcut" platformName="CapCut" platformColor="bg-tiktok" platformIcon={<Music2 className="w-6 h-6" />} />
    </DashboardLayout>
  );
}
