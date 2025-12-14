import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { MessageCircle } from "lucide-react";

export default function ThreadsAccountsPage() {
  return (
    <DashboardLayout title="Contas Threads">
      <MultiAccountManager platform="threads" platformName="Threads" platformColor="bg-foreground/20" platformIcon={<MessageCircle className="w-6 h-6" />} />
    </DashboardLayout>
  );
}
