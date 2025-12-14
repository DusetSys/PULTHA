import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Clock, LogOut, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function PendingApprovalPage() {
  const { userCode, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-yellow-500/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl animate-pulse-slow" />
      </div>
      
      <div className="glass rounded-2xl p-8 w-full max-w-md relative z-10 text-center">
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-r from-yellow-500 to-orange-500 flex items-center justify-center animate-pulse">
          <Clock className="w-10 h-10 text-foreground" />
        </div>
        
        <h1 className="text-2xl font-display font-bold text-foreground mb-2">
          CONTA PENDENTE
        </h1>
        <p className="text-muted-foreground mb-6">
          Sua conta ainda está aguardando aprovação de um administrador.
        </p>
        
        {userCode && (
          <div className="bg-muted rounded-lg p-4 mb-6">
            <p className="text-sm text-muted-foreground mb-2">SEU ID:</p>
            <span className="text-2xl font-display font-bold text-gradient-social tracking-widest">
              {userCode}
            </span>
          </div>
        )}

        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 mb-6">
          <p className="text-sm text-yellow-600 dark:text-yellow-400">
            Assim que sua conta for aprovada, você terá acesso completo ao sistema.
            Verifique novamente em alguns minutos.
          </p>
        </div>
        
        <div className="flex gap-3">
          <Button onClick={handleRefresh} className="flex-1" variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" />
            Verificar Novamente
          </Button>
          <Button onClick={handleSignOut} variant="destructive">
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </div>
    </div>
  );
}
