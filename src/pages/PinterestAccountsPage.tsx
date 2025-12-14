import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Image } from "lucide-react";

export default function PinterestAccountsPage() {
  return (
    <DashboardLayout title="Contas Pinterest">
      <MultiAccountManager 
        platform="pinterest" 
        platformName="Pinterest" 
        platformColor="bg-red-600" 
        platformIcon={<Image className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
