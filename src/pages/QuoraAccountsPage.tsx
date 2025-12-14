import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { HelpCircle } from "lucide-react";

export default function QuoraAccountsPage() {
  return (
    <DashboardLayout title="Contas Quora">
      <MultiAccountManager 
        platform="quora" 
        platformName="Quora" 
        platformColor="bg-red-700" 
        platformIcon={<HelpCircle className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
