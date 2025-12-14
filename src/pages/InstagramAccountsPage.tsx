import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Instagram } from "lucide-react";

export default function InstagramAccountsPage() {
  return (
    <DashboardLayout
      title="Instagram"
      description="Gerencie suas contas do Instagram com suporte a proxy (máx. 100)"
    >
      <MultiAccountManager
        platform="instagram"
        platformName="Instagram"
        platformColor="instagram"
        platformIcon={<Instagram className="w-5 h-5 text-instagram" />}
        maxAccounts={100}
        fields={[
          {
            name: "accessToken",
            label: "Access Token (Graph API)",
            type: "password",
            placeholder: "Token de acesso via Facebook Graph API",
          },
          {
            name: "pageId",
            label: "Instagram Business ID",
            type: "text",
            placeholder: "ID da conta business",
          },
        ]}
      />
    </DashboardLayout>
  );
}
