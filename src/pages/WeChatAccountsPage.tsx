import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { MessageSquare } from "lucide-react";

export default function WeChatAccountsPage() {
  return (
    <DashboardLayout title="Contas WeChat">
      <MultiAccountManager 
        platform="wechat" 
        platformName="WeChat" 
        platformColor="bg-green-500" 
        platformIcon={<MessageSquare className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
