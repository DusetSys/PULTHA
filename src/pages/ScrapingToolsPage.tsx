import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ScanSearch,
  Globe,
  Users,
  MessageCircle,
  Database,
  BarChart3,
  ArrowRight,
} from "lucide-react";

const scrapingTools = [
  {
    id: "central",
    name: "Central de Scraping",
    description: "Raspagem unificada de todas as plataformas",
    icon: ScanSearch,
    route: "/scraping-central",
    color: "bg-primary",
  },
  {
    id: "web",
    name: "Web Scraping",
    description: "Extrair dados de qualquer site",
    icon: Globe,
    route: "/web-scraping",
    color: "bg-blue-500",
  },
  {
    id: "contacts",
    name: "Contatos",
    description: "Gerenciar contatos extraídos",
    icon: Users,
    route: "/contacts",
    color: "bg-whatsapp",
  },
  {
    id: "keyword",
    name: "Monitoramento",
    description: "Monitorar palavras-chave em tempo real",
    icon: MessageCircle,
    route: "/keyword-monitor",
    color: "bg-telegram",
  },
  {
    id: "lists",
    name: "Listas",
    description: "Organizar contatos em listas",
    icon: Database,
    route: "/lists",
    color: "bg-purple-500",
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Estatísticas de raspagem",
    icon: BarChart3,
    route: "/scraping-analytics",
    color: "bg-orange-500",
  },
];

export default function ScrapingToolsPage() {
  const navigate = useNavigate();

  return (
    <DashboardLayout title="Raspagens" description="Ferramentas de coleta e extração de dados">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {scrapingTools.map((tool) => {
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
