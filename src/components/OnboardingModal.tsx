import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { 
  Zap, 
  MessageCircle, 
  BarChart3, 
  Users, 
  Rocket,
  ArrowRight,
  Check,
  Sparkles,
  Bell
} from "lucide-react";

interface OnboardingModalProps {
  onComplete: () => void;
}

const slides = [
  {
    icon: Zap,
    iconColor: "text-primary",
    bgGradient: "from-primary/20 to-secondary/20",
    title: "Bem-vindo ao DUSETSYS!",
    description: "Sua plataforma completa de automação de marketing em redes sociais.",
    highlight: "Vamos fazer um tour rápido?",
  },
  {
    icon: Users,
    iconColor: "text-whatsapp",
    bgGradient: "from-whatsapp/20 to-whatsapp/10",
    title: "Gerencie Contatos",
    description: "Importe, organize e segmente milhares de contatos de forma inteligente.",
    highlight: "Suporte a 25+ plataformas",
  },
  {
    icon: MessageCircle,
    iconColor: "text-telegram",
    bgGradient: "from-telegram/20 to-telegram/10",
    title: "Campanhas em Massa",
    description: "Envie mensagens personalizadas para todos os seus contatos automaticamente.",
    highlight: "WhatsApp, Telegram e mais",
  },
  {
    icon: BarChart3,
    iconColor: "text-facebook",
    bgGradient: "from-facebook/20 to-facebook/10",
    title: "Analytics Poderosos",
    description: "Acompanhe o desempenho das suas campanhas em tempo real.",
    highlight: "Relatórios detalhados",
  },
  {
    icon: Rocket,
    iconColor: "text-instagram-pink",
    bgGradient: "from-instagram-pink/20 to-instagram-orange/10",
    title: "Pronto para Começar!",
    description: "Você está a um passo de revolucionar seu marketing digital.",
    highlight: "Vamos lá!",
  },
];

export function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const handleNext = () => {
    if (isAnimating) return;
    
    if (currentSlide < slides.length - 1) {
      setIsAnimating(true);
      setTimeout(() => {
        setCurrentSlide(currentSlide + 1);
        setIsAnimating(false);
      }, 300);
    } else {
      onComplete();
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  const slide = slides[currentSlide];
  const Icon = slide.icon;
  const isLastSlide = currentSlide === slides.length - 1;

  return (
    <Dialog open={true} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-0 bg-transparent shadow-none">
        <div className="glass-warm rounded-2xl overflow-hidden">
          {/* Progress bar */}
          <div className="flex gap-1 p-4 pb-0">
            {slides.map((_, index) => (
              <div
                key={index}
                className={`h-1 flex-1 rounded-full transition-all duration-500 ${
                  index <= currentSlide ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>

          {/* Content */}
          <div 
            className={`p-8 text-center transition-all duration-300 ${
              isAnimating ? "opacity-0 translate-x-4" : "opacity-100 translate-x-0"
            }`}
          >
            {/* Icon with animation */}
            <div 
              className={`w-24 h-24 mx-auto mb-6 rounded-2xl bg-gradient-to-r ${slide.bgGradient} flex items-center justify-center animate-float`}
            >
              <Icon className={`w-12 h-12 ${slide.iconColor}`} />
            </div>

            {/* Title */}
            <h2 className="text-2xl font-display font-black text-foreground mb-3">
              {slide.title}
            </h2>

            {/* Description */}
            <p className="text-muted-foreground mb-4">
              {slide.description}
            </p>

            {/* Highlight badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-bold">
              <Sparkles className="w-4 h-4" />
              {slide.highlight}
            </div>
          </div>

          {/* Actions */}
          <div className="p-6 pt-0 flex gap-3">
            {!isLastSlide && (
              <Button
                variant="ghost"
                onClick={handleSkip}
                className="flex-1 text-muted-foreground"
              >
                Pular
              </Button>
            )}
            <Button
              onClick={handleNext}
              className={`flex-1 font-bold gap-2 ${isLastSlide ? 'w-full' : ''}`}
            >
              {isLastSlide ? (
                <>
                  <Check className="w-4 h-4" />
                  Começar
                </>
              ) : (
                <>
                  Próximo
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function useOnboarding() {
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  const showWelcomeNotification = useCallback(async () => {
    if (!("Notification" in window)) return;

    // Request permission if not granted
    if (Notification.permission === "default") {
      await Notification.requestPermission();
    }

    if (Notification.permission === "granted") {
      const notification = new Notification("🎉 Bem-vindo ao DUSETSYS!", {
        body: "Seu app foi instalado com sucesso! Pronto para revolucionar seu marketing digital.",
        icon: "/pwa-192x192.png",
        badge: "/pwa-192x192.png",
        tag: "welcome-notification",
      });

      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    }
  }, []);

  useEffect(() => {
    // Check if running as installed PWA
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    setIsStandalone(standalone);

    // Check if first time
    const hasSeenOnboarding = localStorage.getItem("dusetsys_onboarding_complete");
    const hasReceivedWelcome = localStorage.getItem("dusetsys_welcome_notification");
    
    if (standalone && !hasSeenOnboarding) {
      // Small delay for better UX
      setTimeout(() => setShowOnboarding(true), 500);
    }

    // Show welcome push notification on first PWA install
    if (standalone && !hasReceivedWelcome) {
      showWelcomeNotification();
      localStorage.setItem("dusetsys_welcome_notification", "true");
    }
  }, [showWelcomeNotification]);

  const completeOnboarding = () => {
    localStorage.setItem("dusetsys_onboarding_complete", "true");
    setShowOnboarding(false);
  };

  const resetOnboarding = () => {
    localStorage.removeItem("dusetsys_onboarding_complete");
    localStorage.removeItem("dusetsys_welcome_notification");
  };

  return {
    showOnboarding,
    isStandalone,
    completeOnboarding,
    resetOnboarding,
  };
}