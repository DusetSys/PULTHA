import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAccountStatus } from "@/hooks/useAccountStatus";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  MessageCircle,
  Send,
  Instagram,
  Facebook,
  ArrowRight,
  CheckCircle,
  Sparkles,
  Rocket,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const WIZARD_STORAGE_KEY = "dusetsys_wizard_completed";

const steps = [
  {
    id: "welcome",
    title: "Bem-vindo ao DUSETSYS!",
    description: "Vamos configurar sua primeira conta para começar a usar o sistema.",
    icon: Sparkles,
  },
  {
    id: "choose-platform",
    title: "Escolha uma plataforma",
    description: "Selecione a rede social que deseja configurar primeiro.",
    icon: Users,
  },
  {
    id: "complete",
    title: "Configuração concluída!",
    description: "Agora você pode explorar todas as funcionalidades do sistema.",
    icon: Rocket,
  },
];

const platforms = [
  { id: "whatsapp", name: "WhatsApp", icon: MessageCircle, color: "bg-whatsapp", route: "/accounts" },
  { id: "telegram", name: "Telegram", icon: Send, color: "bg-telegram", route: "/platform/telegram" },
  { id: "instagram", name: "Instagram", icon: Instagram, color: "bg-gradient-to-r from-instagram-pink to-instagram-orange", route: "/platform/instagram" },
  { id: "facebook", name: "Facebook", icon: Facebook, color: "bg-facebook", route: "/platform/facebook" },
];

export function useSetupWizard() {
  const { hasAnyAccount, loading } = useAccountStatus();
  const [showWizard, setShowWizard] = useState(false);

  useEffect(() => {
    if (loading) return;

    const wizardCompleted = localStorage.getItem(WIZARD_STORAGE_KEY);
    
    // Show wizard if no accounts and wizard not completed
    if (!hasAnyAccount && !wizardCompleted) {
      // Small delay to let the page load first
      const timer = setTimeout(() => setShowWizard(true), 1000);
      return () => clearTimeout(timer);
    }
  }, [hasAnyAccount, loading]);

  const completeWizard = () => {
    localStorage.setItem(WIZARD_STORAGE_KEY, "true");
    setShowWizard(false);
  };

  const skipWizard = () => {
    localStorage.setItem(WIZARD_STORAGE_KEY, "skipped");
    setShowWizard(false);
  };

  return { showWizard, completeWizard, skipWizard };
}

export function SetupWizard() {
  const navigate = useNavigate();
  const { showWizard, completeWizard, skipWizard } = useSetupWizard();
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);

  if (!showWizard) return null;

  const progress = ((currentStep + 1) / steps.length) * 100;
  const step = steps[currentStep];
  const StepIcon = step.icon;

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePlatformSelect = (platformId: string) => {
    setSelectedPlatform(platformId);
  };

  const handleGoToPlatform = () => {
    const platform = platforms.find((p) => p.id === selectedPlatform);
    if (platform) {
      completeWizard();
      navigate(platform.route);
    }
  };

  const handleSkip = () => {
    skipWizard();
  };

  const handleExplore = () => {
    completeWizard();
    navigate("/social-networks");
  };

  return (
    <Dialog open={showWizard} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-lg" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-primary to-secondary flex items-center justify-center">
              <StepIcon className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <DialogTitle>{step.title}</DialogTitle>
              <DialogDescription>{step.description}</DialogDescription>
            </div>
          </div>
          <Progress value={progress} className="h-2 mt-4" />
        </DialogHeader>

        <div className="py-6">
          {currentStep === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-lg bg-muted/50 text-center">
                  <p className="text-2xl font-bold text-whatsapp">📱</p>
                  <p className="text-sm font-medium mt-1">Redes Sociais</p>
                  <p className="text-xs text-muted-foreground">20+ plataformas</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50 text-center">
                  <p className="text-2xl font-bold text-telegram">🔍</p>
                  <p className="text-sm font-medium mt-1">Raspagens</p>
                  <p className="text-xs text-muted-foreground">Coleta de dados</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50 text-center">
                  <p className="text-2xl font-bold text-primary">🚀</p>
                  <p className="text-sm font-medium mt-1">Marketing</p>
                  <p className="text-xs text-muted-foreground">Disparos em massa</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50 text-center">
                  <p className="text-2xl font-bold text-purple-500">⚙️</p>
                  <p className="text-sm font-medium mt-1">Serviços</p>
                  <p className="text-xs text-muted-foreground">Ferramentas extras</p>
                </div>
              </div>
              <p className="text-sm text-center text-muted-foreground">
                Para começar, você precisa cadastrar pelo menos uma conta de rede social.
              </p>
            </div>
          )}

          {currentStep === 1 && (
            <div className="space-y-3">
              {platforms.map((platform) => {
                const Icon = platform.icon;
                const isSelected = selectedPlatform === platform.id;
                return (
                  <button
                    key={platform.id}
                    onClick={() => handlePlatformSelect(platform.id)}
                    className={cn(
                      "w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all",
                      isSelected
                        ? "border-primary bg-primary/10"
                        : "border-transparent bg-muted/50 hover:bg-muted"
                    )}
                  >
                    <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", platform.color)}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">{platform.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {platform.id === "whatsapp" && "Contatos telefônicos, grupos"}
                        {platform.id === "telegram" && "Grupos, canais, bots"}
                        {platform.id === "instagram" && "Perfis, seguidores, hashtags"}
                        {platform.id === "facebook" && "Páginas, grupos, perfis"}
                      </p>
                    </div>
                    {isSelected && <CheckCircle className="w-5 h-5 text-primary" />}
                  </button>
                );
              })}
            </div>
          )}

          {currentStep === 2 && (
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
              <p className="text-muted-foreground">
                Você está pronto para começar! Explore o sistema e cadastre suas contas para liberar todo o potencial da plataforma.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={handleSkip}>
            Pular
          </Button>
          
          <div className="flex gap-2">
            {currentStep === 0 && (
              <Button onClick={handleNext} className="gap-2">
                Começar <ArrowRight className="w-4 h-4" />
              </Button>
            )}
            {currentStep === 1 && (
              <Button onClick={handleGoToPlatform} disabled={!selectedPlatform} className="gap-2">
                Configurar {selectedPlatform && platforms.find((p) => p.id === selectedPlatform)?.name}
                <ArrowRight className="w-4 h-4" />
              </Button>
            )}
            {currentStep === 2 && (
              <Button onClick={handleExplore} className="gap-2">
                Explorar Sistema <ArrowRight className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
