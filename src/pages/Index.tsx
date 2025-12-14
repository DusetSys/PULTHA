import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { 
  Zap, 
  MessageCircle, 
  Send, 
  Instagram, 
  Facebook, 
  Bot,
  Rocket,
  Database,
  ChevronRight
} from "lucide-react";

export default function Index() {
  const navigate = useNavigate();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      navigate("/dashboard");
    }
  }, [user, isLoading, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background overflow-hidden safe-area-top safe-area-bottom">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-whatsapp/10 via-transparent to-facebook/10" />
        <div className="absolute top-1/4 right-1/4 w-[500px] h-[500px] bg-telegram/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 left-1/4 w-[500px] h-[500px] bg-instagram-pink/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="p-6 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-whatsapp via-telegram to-facebook flex items-center justify-center animate-float">
              <Zap className="w-5 h-5 text-foreground" />
            </div>
            <span className="text-xl font-display font-bold text-gradient-social">BADARO</span>
          </div>
          <Button variant="cyber" onClick={() => navigate("/auth")}>
            Entrar
          </Button>
        </header>

        {/* Hero */}
        <main className="flex-1 flex flex-col items-center justify-center text-center px-6 -mt-20">
          <div className="mb-6 flex gap-3 items-center">
            <div className="w-12 h-12 rounded-xl bg-whatsapp/20 flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-whatsapp" />
            </div>
            <div className="w-12 h-12 rounded-xl bg-telegram/20 flex items-center justify-center">
              <Send className="w-6 h-6 text-telegram" />
            </div>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-instagram-pink/20 to-instagram-orange/20 flex items-center justify-center">
              <Instagram className="w-6 h-6 text-instagram-pink" />
            </div>
            <div className="w-12 h-12 rounded-xl bg-facebook/20 flex items-center justify-center">
              <Facebook className="w-6 h-6 text-facebook" />
            </div>
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-bold text-foreground mb-4 leading-tight">
            Marketing em <br />
            <span className="text-gradient-social">Redes Sociais</span>
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mb-8">
            Sistema completo de raspagem, armazenamento, formatação e disparo em massa 
            para todas as plataformas. Potencializado com IA.
          </p>

          <div className="flex flex-col sm:flex-row gap-4">
            <Button size="xl" onClick={() => navigate("/auth")} className="group">
              <Rocket className="w-5 h-5 mr-2" />
              Começar Agora
              <ChevronRight className="w-5 h-5 ml-1 group-hover:translate-x-1 transition-transform" />
            </Button>
            <Button size="xl" variant="outline" onClick={() => navigate("/auth")}>
              <Bot className="w-5 h-5 mr-2" />
              Conhecer BADARO IA
            </Button>
          </div>
        </main>

        {/* Features */}
        <section className="p-6 pb-12">
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="glass p-6 rounded-xl">
              <div className="w-12 h-12 rounded-lg bg-whatsapp/20 flex items-center justify-center mb-4">
                <Database className="w-6 h-6 text-whatsapp" />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground mb-2">Raspagem</h3>
              <p className="text-sm text-muted-foreground">
                Colete dados de todas as redes sociais de forma automatizada
              </p>
            </div>
            <div className="glass p-6 rounded-xl">
              <div className="w-12 h-12 rounded-lg bg-telegram/20 flex items-center justify-center mb-4">
                <Rocket className="w-6 h-6 text-telegram" />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground mb-2">Automação</h3>
              <p className="text-sm text-muted-foreground">
                Dispare mensagens em massa com configurações avançadas
              </p>
            </div>
            <div className="glass p-6 rounded-xl">
              <div className="w-12 h-12 rounded-lg bg-instagram-pink/20 flex items-center justify-center mb-4">
                <Bot className="w-6 h-6 text-instagram-pink" />
              </div>
              <h3 className="font-display font-bold text-lg text-foreground mb-2">BADARO IA</h3>
              <p className="text-sm text-muted-foreground">
                Assistente inteligente para otimizar suas campanhas
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
