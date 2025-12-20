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
    
    if (!login.trim() || !accessCode.trim()) {
      toast.error("Preencha todos os campos");
      return;
    }

    setIsLoading(true);

    try {
      // Validate the access code
      const { data: codeData, error: codeError } = await supabase
        .from("referral_codes")
        .select("*")
        .eq("code", accessCode.toUpperCase().trim())
        .eq("is_active", true)
        .single();

      if (codeError || !codeData) {
        toast.error("Código de acesso inválido ou inativo");
        setIsLoading(false);
        return;
      }

      // Check if code has expired
      if (codeData.expires_at && new Date(codeData.expires_at) < new Date()) {
        toast.error("Código de acesso expirado");
        setIsLoading(false);
        return;
      }

      // Check if code has reached max uses
      if (codeData.max_uses && codeData.current_uses >= codeData.max_uses) {
        toast.error("Código de acesso atingiu o limite de uso");
        setIsLoading(false);
        return;
      }

      // Increment the usage count
      await supabase
        .from("referral_codes")
        .update({ current_uses: (codeData.current_uses || 0) + 1 })
        .eq("id", codeData.id);

      // Store user session in localStorage (matching AuthContext expected keys)
      const userSession = {
        login: login.trim(),
        code: accessCode.toUpperCase().trim(),
        loginTime: new Date().toISOString(),
      };
      localStorage.setItem("badaro_user_session", JSON.stringify(userSession));

      toast.success(`Bem-vindo, ${login}!`);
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
