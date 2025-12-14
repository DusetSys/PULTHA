import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { MessageCircle } from "lucide-react";

export default function MessengerAccountsPage() {
  return (
    <DashboardLayout title="Contas Messenger">
      <MultiAccountManager platform="messenger" platformName="Messenger" platformColor="bg-facebook" platformIcon={<MessageCircle className="w-6 h-6" />} />
    </DashboardLayout>
  );
}
