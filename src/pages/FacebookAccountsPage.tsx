import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Facebook } from "lucide-react";

export default function FacebookAccountsPage() {
  return (
    <DashboardLayout
      title="Facebook"
      description="Gerencie suas contas e páginas do Facebook com suporte a proxy"
    >
      <MultiAccountManager
        platform="facebook"
        platformName="Facebook"
        platformColor="facebook"
        platformIcon={<Facebook className="w-5 h-5 text-facebook" />}
        maxAccounts={100}
        fields={[
          {
            name: "accessToken",
            label: "Access Token",
            type: "password",
            placeholder: "Cole seu token de acesso",
          },
          {
            name: "pageId",
            label: "Page ID",
            type: "text",
            placeholder: "ID da página",
          },
        ]}
      />
    </DashboardLayout>
  );
}
