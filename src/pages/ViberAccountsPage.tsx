import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { MessageCircle } from "lucide-react";

export default function ViberAccountsPage() {
  return (
    <DashboardLayout title="Contas Viber">
      <MultiAccountManager platform="viber" platformName="Viber" platformColor="bg-viber" platformIcon={<MessageCircle className="w-6 h-6" />} />
    </DashboardLayout>
  );
}
