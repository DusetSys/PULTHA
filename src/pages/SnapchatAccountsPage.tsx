import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Ghost } from "lucide-react";

export default function SnapchatAccountsPage() {
  return (
    <DashboardLayout title="Contas Snapchat">
      <MultiAccountManager 
        platform="snapchat" 
        platformName="Snapchat" 
        platformColor="bg-yellow-400" 
        platformIcon={<Ghost className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
