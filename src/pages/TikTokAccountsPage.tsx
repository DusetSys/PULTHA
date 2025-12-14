import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Music } from "lucide-react";

export default function TikTokAccountsPage() {
  return (
    <DashboardLayout
      title="TikTok"
      description="Gerencie suas contas do TikTok com suporte a proxy (máx. 100)"
    >
      <MultiAccountManager
        platform="tiktok"
        platformName="TikTok"
        platformColor="tiktok"
        platformIcon={<Music className="w-5 h-5 text-tiktok" />}
        maxAccounts={100}
        fields={[
          {
            name: "accessToken",
            label: "Access Token",
            type: "password",
            placeholder: "Token de acesso TikTok",
          },
          {
            name: "openId",
            label: "Open ID",
            type: "text",
            placeholder: "ID do usuário TikTok",
          },
        ]}
      />
    </DashboardLayout>
  );
}
