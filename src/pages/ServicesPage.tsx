import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Phone,
  Mail,
  FileSpreadsheet,
  CheckCircle,
  Globe,
  Mic,
  CreditCard,
  Link2,
  ArrowRight,
} from "lucide-react";

const services = [
  {
    id: "virtual-numbers",
    name: "Números Virtuais",
    description: "Comprar números para verificação",
    icon: Phone,
    route: "/virtual-numbers",
    color: "bg-whatsapp",
  },
  {
    id: "validation",
    name: "Validação",
    description: "Validar números de telefone",
    icon: CheckCircle,
    route: "/validation",
    color: "bg-blue-500",
  },
  {
    id: "formatting",
    name: "Formatação",
    description: "Formatar e limpar dados",
    icon: FileSpreadsheet,
    route: "/formatting",
    color: "bg-purple-500",
  },
  {
    id: "cloud",
    name: "Google & Microsoft",
    description: "Integração com serviços cloud",
    icon: Globe,
    route: "/cloud-scraping",
    color: "bg-telegram",
  },
  {
    id: "audio",
    name: "Biblioteca de Áudio",
    description: "Gerar áudios com IA",
    icon: Mic,
    route: "/badaro-settings",
    color: "bg-orange-500",
  },
  {
    id: "credits",
    name: "Créditos",
    description: "Gerenciar saldo e recargas",
    icon: CreditCard,
    route: "/credits",
    color: "bg-green-500",
  },
  {
    id: "referrals",
    name: "Convites",
    description: "Programa de indicações",
    icon: Link2,
    route: "/my-referrals",
    color: "bg-pink-500",
  },
  {
    id: "plans",
    name: "Planos",
    description: "Ver planos disponíveis",
    icon: CreditCard,
    route: "/plans",
    color: "bg-primary",
  },
];

export default function ServicesPage() {
  const navigate = useNavigate();

  return (
    <DashboardLayout title="Serviços" description="Ferramentas e serviços adicionais">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {services.map((service) => {
          const Icon = service.icon;
          return (
            <Card
              key={service.id}
              className="glass cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-300"
              onClick={() => navigate(service.route)}
            >
              <CardHeader className="pb-2">
                <div className={`w-12 h-12 rounded-xl ${service.color} flex items-center justify-center mb-3`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <CardTitle className="text-lg">{service.name}</CardTitle>
                <CardDescription className="text-xs">{service.description}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <Button variant="outline" size="sm" className="w-full gap-2">
                  Acessar <ArrowRight className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </DashboardLayout>
  );
}
