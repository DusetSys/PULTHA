import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Send } from "lucide-react";

export default function TelegramAccountsPage() {
  return (
    <DashboardLayout
      title="Telegram"
      description="Gerencie suas contas e bots do Telegram com suporte a proxy (máx. 100)"
    >
      <MultiAccountManager
        platform="telegram"
        platformName="Telegram"
        platformColor="telegram"
        platformIcon={<Send className="w-5 h-5 text-telegram" />}
        maxAccounts={100}
        fields={[
          {
            name: "botToken",
            label: "Bot Token",
            type: "password",
            placeholder: "Token do bot (@BotFather)",
          },
          {
            name: "chatId",
            label: "Chat ID (opcional)",
            type: "text",
            placeholder: "ID do chat/grupo",
          },
        ]}
      />
    </DashboardLayout>
  );
}
