import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { MessageCircle } from "lucide-react";

export default function DiscordAccountsPage() {
  return (
    <DashboardLayout title="Contas Discord">
      <MultiAccountManager platform="discord" platformName="Discord" platformColor="bg-discord" platformIcon={<MessageCircle className="w-6 h-6" />} />
    </DashboardLayout>
  );
}
