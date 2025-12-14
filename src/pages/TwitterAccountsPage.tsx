import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Twitter } from "lucide-react";

export default function TwitterAccountsPage() {
  return (
    <DashboardLayout
      title="X (Twitter)"
      description="Gerencie suas contas do X/Twitter com suporte a proxy (máx. 100)"
    >
      <MultiAccountManager
        platform="twitter"
        platformName="X/Twitter"
        platformColor="twitter"
        platformIcon={<Twitter className="w-5 h-5 text-twitter" />}
        maxAccounts={100}
        fields={[
          {
            name: "apiKey",
            label: "API Key",
            type: "password",
            placeholder: "Chave da API",
          },
          {
            name: "apiSecret",
            label: "API Secret",
            type: "password",
            placeholder: "Secret da API",
          },
          {
            name: "accessToken",
            label: "Access Token",
            type: "password",
            placeholder: "Token de acesso",
          },
          {
            name: "accessTokenSecret",
            label: "Access Token Secret",
            type: "password",
            placeholder: "Secret do token",
          },
        ]}
      />
    </DashboardLayout>
  );
}
