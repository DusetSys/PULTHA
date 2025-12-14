import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Tv } from "lucide-react";

export default function TwitchAccountsPage() {
  return (
    <DashboardLayout title="Contas Twitch">
      <MultiAccountManager 
        platform="twitch" 
        platformName="Twitch" 
        platformColor="bg-purple-500" 
        platformIcon={<Tv className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
