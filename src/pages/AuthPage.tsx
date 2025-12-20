import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { LogIn, KeyRound, User } from "lucide-react";

export default function AuthPage() {
  const navigate = useNavigate();
  const [login, setLogin] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const userCode = login.trim();
    const password = accessCode.trim();

    if (!userCode || !password) {
      toast.error("Preencha todos os campos");
      return;
    }

    setIsLoading(true);

    try {
      // 1) Lookup user by code to get their internal email
      const { data: lookupData, error: lookupError } = await supabase.rpc("lookup_user_by_code", {
        p_code: userCode,
      });

      const record = Array.isArray(lookupData) ? lookupData[0] : null;
      const email = record?.email as string | undefined;

      if (lookupError || !email) {
        toast.error("Usuário não encontrado");
        return;
      }

      if (record?.is_blocked) {
        toast.error("Usuário bloqueado. Fale com o administrador.");
        return;
      }

      if (!record?.is_approved) {
        toast.error("Conta pendente de aprovação.");
        return;
      }

      // 2) Authenticate with email/password
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        toast.error("Código do usuário ou senha inválidos");
        return;
      }

      // 3) Store UX session (used only for display)
      const userSession = {
        login: userCode,
        code: userCode,
        loginTime: new Date().toISOString(),
      };
      localStorage.setItem("badaro_user_session", JSON.stringify(userSession));

      toast.success(`Bem-vindo, ${userCode}!`);
      navigate("/dashboard");
    } catch (error) {
      console.error("Login error:", error);
      toast.error("Erro ao fazer login. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-border/50 shadow-2xl">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <LogIn className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-display">Entrar no Sistema</CardTitle>
          <CardDescription>
            Digite seu login e o código de acesso fornecido pelo administrador
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="login" className="flex items-center gap-2">
                <User className="w-4 h-4" />
                Login
              </Label>
              <Input
                id="login"
                type="text"
                placeholder="Seu nome de usuário"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                disabled={isLoading}
                autoComplete="username"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="accessCode" className="flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                Código de Acesso
              </Label>
              <Input
                id="accessCode"
                type="text"
                placeholder="Ex: ABC123"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                disabled={isLoading}
                className="uppercase tracking-widest font-mono"
                maxLength={20}
              />
            </div>

            <Button 
              type="submit" 
              className="w-full" 
              size="lg"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="animate-spin mr-2">⏳</span>
                  Entrando...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 mr-2" />
                  Entrar
                </>
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Não tem um código? Solicite ao administrador do sistema.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
