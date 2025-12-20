import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Phone,
  FileSpreadsheet,
  CheckCircle,
  Globe,
  Mic,
  CreditCard,
  Link2,
  ArrowRight,
  Wrench,
  DollarSign,
  Users,
  Shield,
  Zap,
  Database,
  Settings,
  LayoutGrid,
} from "lucide-react";

interface Service {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  route: string;
  color: string;
  badge?: string;
}

interface ServiceCategory {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  services: Service[];
}

const serviceCategories: ServiceCategory[] = [
  {
    id: "tools",
    name: "Ferramentas",
    description: "Utilitários para processamento de dados",
    icon: Wrench,
    services: [
      {
        id: "virtual-numbers",
        name: "Números Virtuais",
        description: "Comprar números temporários para verificação de contas",
        icon: Phone,
        route: "/virtual-numbers",
        color: "bg-emerald-500",
        badge: "SMS",
      },
      {
        id: "validation",
        name: "Validação",
        description: "Verificar se números existem no WhatsApp",
        icon: CheckCircle,
        route: "/validation",
        color: "bg-blue-500",
      },
      {
        id: "formatting",
        name: "Formatação",
        description: "Limpar, formatar e processar listas de contatos",
        icon: FileSpreadsheet,
        route: "/formatting",
        color: "bg-purple-500",
      },
    ],
  },
  {
    id: "integrations",
    name: "Integrações",
    description: "Conexões com serviços externos",
    icon: Globe,
    services: [
      {
        id: "cloud",
        name: "Google & Microsoft",
        description: "Sincronizar contatos e dados da nuvem",
        icon: Globe,
        route: "/cloud-scraping",
        color: "bg-sky-500",
      },
      {
        id: "audio",
        name: "BADARO IA",
        description: "Gerar áudios, textos e imagens com IA",
        icon: Mic,
        route: "/badaro-ai-settings",
        color: "bg-orange-500",
        badge: "IA",
      },
    ],
  },
  {
    id: "financial",
    name: "Financeiro",
    description: "Créditos, planos e pagamentos",
    icon: DollarSign,
    services: [
      {
        id: "credits",
        name: "Créditos",
        description: "Ver saldo e histórico de transações",
        icon: CreditCard,
        route: "/credits",
        color: "bg-green-500",
      },
      {
        id: "plans",
        name: "Planos",
        description: "Upgrade e recursos premium",
        icon: Zap,
        route: "/plans",
        color: "bg-primary",
      },
      {
        id: "referrals",
        name: "Indicações",
        description: "Convide amigos e ganhe bônus",
        icon: Users,
        route: "/my-referrals",
        color: "bg-pink-500",
      },
    ],
  },
  {
    id: "management",
    name: "Gerenciamento",
    description: "Configurações e dados",
    icon: Settings,
    services: [
      {
        id: "proxies",
        name: "Proxies",
        description: "Gerenciar pool de proxies para automação",
        icon: Shield,
        route: "/proxy-manager",
        color: "bg-slate-600",
      },
      {
        id: "preferences",
        name: "Preferências",
        description: "Configurações de usuário e sistema",
        icon: Settings,
        route: "/settings",
        color: "bg-gray-500",
      },
    ],
  },
];

export default function ServicesPage() {
  const navigate = useNavigate();

  return (
    <DashboardLayout title="Serviços" description="Ferramentas e serviços operacionais">
      <div className="space-y-8">
        {serviceCategories.map((category) => {
          const CategoryIcon = category.icon;
          return (
            <div key={category.id} className="space-y-4">
              {/* Category Header */}
              <div className="flex items-center gap-3 pb-2 border-b border-border/50">
                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                  <CategoryIcon className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">{category.name}</h2>
                  <p className="text-sm text-muted-foreground">{category.description}</p>
                </div>
              </div>

              {/* Services Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {category.services.map((service) => {
                  const Icon = service.icon;
                  return (
                    <Card
                      key={service.id}
                      className="group cursor-pointer border-border/50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300"
                      onClick={() => navigate(service.route)}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div className={`w-12 h-12 rounded-xl ${service.color} flex items-center justify-center shadow-lg`}>
                            <Icon className="w-6 h-6 text-white" />
                          </div>
                          {service.badge && (
                            <Badge variant="secondary" className="text-[10px] px-2">
                              {service.badge}
                            </Badge>
                          )}
                        </div>
                        <CardTitle className="text-base mt-3 group-hover:text-primary transition-colors">
                          {service.name}
                        </CardTitle>
                        <CardDescription className="text-xs leading-relaxed">
                          {service.description}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="w-full gap-2 text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-all"
                        >
                          Acessar
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Quick Stats */}
        <div className="mt-8 p-4 rounded-xl bg-muted/30 border border-border/50">
          <div className="flex items-center gap-2 mb-3">
            <LayoutGrid className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">Resumo Rápido</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="text-center p-3 rounded-lg bg-background/50">
              <div className="text-2xl font-bold text-primary">
                {serviceCategories.reduce((acc, cat) => acc + cat.services.length, 0)}
              </div>
              <div className="text-xs text-muted-foreground">Serviços</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-background/50">
              <div className="text-2xl font-bold text-emerald-500">
                {serviceCategories.length}
              </div>
              <div className="text-xs text-muted-foreground">Categorias</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-background/50">
              <div className="text-2xl font-bold text-blue-500">24/7</div>
              <div className="text-xs text-muted-foreground">Disponível</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-background/50">
              <div className="text-2xl font-bold text-orange-500">IA</div>
              <div className="text-xs text-muted-foreground">Integrada</div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
