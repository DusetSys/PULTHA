import DashboardLayout from "@/components/DashboardLayout";
import ContactsManager from "@/components/ContactsManager";
import AdditionalServices from "@/components/AdditionalServices";
import BulkWhatsAppImport from "@/components/BulkWhatsAppImport";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Wrench, Upload, MessageCircle } from "lucide-react";

export default function ContactsPage() {
  return (
    <DashboardLayout 
      title="Contatos" 
      description="Gerencie seus contatos e use serviços de processamento de dados"
    >
      <Tabs defaultValue="contacts" className="space-y-6">
        <TabsList className="grid w-full max-w-2xl grid-cols-3">
          <TabsTrigger value="contacts" className="gap-2">
            <Users className="w-4 h-4" /> Contatos
          </TabsTrigger>
          <TabsTrigger value="import" className="gap-2">
            <MessageCircle className="w-4 h-4" /> Importar WhatsApp
          </TabsTrigger>
          <TabsTrigger value="services" className="gap-2">
            <Wrench className="w-4 h-4" /> Serviços
          </TabsTrigger>
        </TabsList>

        <TabsContent value="contacts">
          <ContactsManager />
        </TabsContent>

        <TabsContent value="import">
          <BulkWhatsAppImport />
        </TabsContent>

        <TabsContent value="services">
          <AdditionalServices />
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}
