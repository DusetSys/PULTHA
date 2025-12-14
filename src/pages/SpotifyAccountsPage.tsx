import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Music } from "lucide-react";

export default function SpotifyAccountsPage() {
  return (
    <DashboardLayout title="Contas Spotify">
      <MultiAccountManager 
        platform="spotify" 
        platformName="Spotify" 
        platformColor="bg-green-500" 
        platformIcon={<Music className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
