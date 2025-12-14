import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { MessageSquare } from "lucide-react";

export default function RedditAccountsPage() {
  return (
    <DashboardLayout title="Contas Reddit">
      <MultiAccountManager 
        platform="reddit" 
        platformName="Reddit" 
        platformColor="bg-orange-500" 
        platformIcon={<MessageSquare className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
