import DashboardLayout from "@/components/DashboardLayout";
import ContactsManager from "@/components/ContactsManager";

export default function ContactsPage() {
  return (
    <DashboardLayout 
      title="Contatos" 
      description="Gerencie seus contatos de redes sociais para campanhas de marketing"
    >
      <ContactsManager />
    </DashboardLayout>
  );
}
