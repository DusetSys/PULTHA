import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Youtube } from "lucide-react";

export default function YouTubeAccountsPage() {
  return (
    <DashboardLayout
      title="YouTube"
      description="Gerencie suas contas do YouTube com suporte a proxy (máx. 100)"
    >
      <MultiAccountManager
        platform="youtube"
        platformName="YouTube"
        platformColor="youtube"
        platformIcon={<Youtube className="w-5 h-5 text-youtube" />}
        maxAccounts={100}
        fields={[
          {
            name: "apiKey",
            label: "API Key",
            type: "password",
            placeholder: "Chave da API do YouTube",
          },
          {
            name: "channelId",
            label: "Channel ID",
            type: "text",
            placeholder: "ID do canal",
          },
        ]}
      />
    </DashboardLayout>
  );
}
