import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Download, 
  Smartphone, 
  Share, 
  Plus, 
  MoreVertical, 
  Check, 
  ArrowLeft,
  Zap,
  Sun,
  Moon,
  Apple,
  Chrome
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallPage() {
  const navigate = useNavigate();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop");

  useEffect(() => {
    // Detect platform
    const userAgent = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(userAgent)) {
      setPlatform("ios");
    } else if (/android/.test(userAgent)) {
      setPlatform("android");
    } else {
      setPlatform("desktop");
    }

    // Check if app is already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    // Check dark mode
    const darkMode = localStorage.getItem('darkMode') === 'true';
    setIsDark(darkMode);
    if (darkMode) {
      document.documentElement.classList.add('dark');
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const toggleDarkMode = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    localStorage.setItem('darkMode', String(newDark));
    if (newDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === "accepted") {
      setIsInstallable(false);
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const iosSteps = [
    { icon: Share, title: "Toque em Compartilhar", description: "Na barra inferior do Safari, toque no ícone de compartilhar (quadrado com seta para cima)" },
    { icon: Plus, title: "Adicionar à Tela de Início", description: "Role para baixo e toque em 'Adicionar à Tela de Início'" },
    { icon: Check, title: "Confirme a instalação", description: "Toque em 'Adicionar' no canto superior direito" },
  ];

  const androidSteps = [
    { icon: MoreVertical, title: "Abra o menu", description: "Toque nos três pontos no canto superior direito do Chrome" },
    { icon: Download, title: "Instalar aplicativo", description: "Toque em 'Instalar aplicativo' ou 'Adicionar à tela inicial'" },
    { icon: Check, title: "Confirme a instalação", description: "Toque em 'Instalar' na janela de confirmação" },
  ];

  const desktopSteps = [
    { icon: Chrome, title: "Ícone de instalação", description: "Clique no ícone de instalação na barra de endereços do navegador" },
    { icon: Download, title: "Instalar", description: "Clique em 'Instalar' na janela de confirmação" },
    { icon: Check, title: "Pronto!", description: "O aplicativo será adicionado aos seus programas" },
  ];

  const currentSteps = platform === "ios" ? iosSteps : platform === "android" ? androidSteps : desktopSteps;

  return (
    <div className="min-h-screen bg-background safe-area-top safe-area-bottom">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-warm" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/15 rounded-full blur-3xl animate-pulse-slow" />
      </div>

      {/* Dark mode toggle */}
      <button
        onClick={toggleDarkMode}
        className="fixed top-4 right-4 p-3 rounded-full bg-card/80 backdrop-blur-sm border border-border z-50 transition-all hover:scale-110"
      >
        {isDark ? <Sun className="w-5 h-5 text-primary" /> : <Moon className="w-5 h-5 text-primary" />}
      </button>

      {/* Back button */}
      <button
        onClick={() => navigate("/auth")}
        className="fixed top-4 left-4 p-3 rounded-full bg-card/80 backdrop-blur-sm border border-border z-50 transition-all hover:scale-110"
      >
        <ArrowLeft className="w-5 h-5 text-primary" />
      </button>

      <div className="relative z-10 p-4 pt-20 pb-8 max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-r from-primary via-secondary to-primary flex items-center justify-center shadow-neon">
            <Zap className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-display font-black text-primary mb-2">
            Instalar DUSETSYS
          </h1>
          <p className="text-secondary font-bold">
            Acesse o app direto da sua tela inicial
          </p>
        </div>

        {/* Already installed message */}
        {isInstalled && (
          <Card className="mb-6 border-green-500/50 bg-green-500/10">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 text-green-500">
                <Check className="w-6 h-6" />
                <div>
                  <p className="font-bold">App já instalado!</p>
                  <p className="text-sm text-muted-foreground">
                    Você pode acessar o DUSETSYS pela sua tela inicial.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick install button for supported browsers */}
        {isInstallable && !isInstalled && (
          <Card className="mb-6 border-primary/50 bg-primary/5">
            <CardContent className="pt-6">
              <Button 
                onClick={handleInstall} 
                className="w-full font-black" 
                size="lg"
              >
                <Download className="w-5 h-5 mr-2" />
                INSTALAR AGORA
              </Button>
              <p className="text-center text-sm text-muted-foreground mt-2">
                Clique para instalar diretamente
              </p>
            </CardContent>
          </Card>
        )}

        {/* Platform tabs */}
        <div className="flex gap-2 mb-6">
          <Button
            variant={platform === "ios" ? "default" : "outline"}
            onClick={() => setPlatform("ios")}
            className="flex-1 gap-2"
          >
            <Apple className="w-4 h-4" />
            iPhone/iPad
          </Button>
          <Button
            variant={platform === "android" ? "default" : "outline"}
            onClick={() => setPlatform("android")}
            className="flex-1 gap-2"
          >
            <Smartphone className="w-4 h-4" />
            Android
          </Button>
          <Button
            variant={platform === "desktop" ? "default" : "outline"}
            onClick={() => setPlatform("desktop")}
            className="flex-1 gap-2"
          >
            <Chrome className="w-4 h-4" />
            Desktop
          </Button>
        </div>

        {/* Installation steps */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {platform === "ios" && <Apple className="w-5 h-5" />}
              {platform === "android" && <Smartphone className="w-5 h-5" />}
              {platform === "desktop" && <Chrome className="w-5 h-5" />}
              Instruções para {platform === "ios" ? "iPhone/iPad" : platform === "android" ? "Android" : "Desktop"}
            </CardTitle>
            <CardDescription>
              {platform === "ios" 
                ? "Siga os passos abaixo usando o Safari" 
                : platform === "android" 
                ? "Siga os passos abaixo usando o Chrome"
                : "Siga os passos abaixo no seu navegador"
              }
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {currentSteps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={index} className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <span className="text-primary font-bold">{index + 1}</span>
                  </div>
                  <div className="flex-1 pt-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className="w-4 h-4 text-primary" />
                      <h3 className="font-bold text-foreground">{step.title}</h3>
                    </div>
                    <p className="text-sm text-muted-foreground">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Benefits */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Vantagens do App</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-whatsapp/20 flex items-center justify-center">
                  <Check className="w-4 h-4 text-whatsapp" />
                </div>
                <span className="text-sm">Acesso rápido pela tela inicial</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-telegram/20 flex items-center justify-center">
                  <Check className="w-4 h-4 text-telegram" />
                </div>
                <span className="text-sm">Funciona offline (recursos básicos)</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-facebook/20 flex items-center justify-center">
                  <Check className="w-4 h-4 text-facebook" />
                </div>
                <span className="text-sm">Notificações push em tempo real</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-instagram-pink/20 flex items-center justify-center">
                  <Check className="w-4 h-4 text-instagram-pink" />
                </div>
                <span className="text-sm">Experiência nativa sem barra do navegador</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* Back to login */}
        <div className="mt-8 text-center">
          <Button variant="outline" onClick={() => navigate("/auth")} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            Voltar para Login
          </Button>
        </div>
      </div>
    </div>
  );
}