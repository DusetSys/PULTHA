import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Rocket,
  Send,
  UserPlus,
  FileText,
  BarChart3,
  RefreshCw,
  ArrowRight,
} from "lucide-react";

const marketingTools = [
  {
    id: "campaigns",
    name: "Campanhas",
    description: "Criar e gerenciar campanhas de disparo",
    icon: Rocket,
    route: "/campaigns",
    color: "bg-primary",
  },
  {
    id: "leads",
    name: "Leads & Opt-in",
    description: "Captura de leads com formulários",
    icon: UserPlus,
    route: "/leads",
    color: "bg-whatsapp",
  },
  {
    id: "templates",
    name: "Templates",
    description: "Modelos de mensagens",
    icon: FileText,
    route: "/formatting",
    color: "bg-blue-500",
  },
  {
    id: "retries",
    name: "Reenvios",
    description: "Gerenciar mensagens falhas",
    icon: RefreshCw,
    route: "/retries",
    color: "bg-orange-500",
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Métricas de campanhas",
    icon: BarChart3,
    route: "/analytics",
    color: "bg-purple-500",
  },
];

export default function MarketingToolsPage() {
  const navigate = useNavigate();

  return (
    <DashboardLayout title="Marketing" description="Ferramentas de disparo e automação">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {marketingTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Card
              key={tool.id}
              className="glass cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all duration-300"
              onClick={() => navigate(tool.route)}
            >
              <CardHeader>
                <div className={`w-14 h-14 rounded-xl ${tool.color} flex items-center justify-center mb-4`}>
                  <Icon className="w-7 h-7 text-white" />
                </div>
                <CardTitle>{tool.name}</CardTitle>
                <CardDescription>{tool.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full gap-2">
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
