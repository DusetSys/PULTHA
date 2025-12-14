import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { CheckCircle, Loader2, MessageCircle, Send, Mail } from "lucide-react";

interface FormData {
  id: string;
  user_id: string;
  name: string;
  title: string;
  description: string | null;
  platform: string;
  thank_you_message: string | null;
  is_active: boolean;
}

export default function OptInFormPage() {
  const { slug } = useParams<{ slug: string }>();
  const [form, setForm] = useState<FormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    if (slug) {
      fetchForm();
    }
  }, [slug]);

  const fetchForm = async () => {
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase
        .from("opt_in_forms")
        .select("*")
        .eq("slug", slug)
        .eq("is_active", true)
        .single();

      if (error || !data) {
        setError("Formulário não encontrado ou inativo");
      } else {
        setForm(data);
      }
    } catch (err) {
      setError("Erro ao carregar formulário");
    }

    setLoading(false);
  };

  const formatPhone = (value: string) => {
    // Remove non-digits
    const digits = value.replace(/\D/g, "");
    
    // Format as Brazilian phone
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form) return;

    if (!consent) {
      toast.error("Você precisa aceitar os termos para continuar");
      return;
    }

    if (!name.trim()) {
      toast.error("Informe seu nome");
      return;
    }

    // Require at least one contact method
    if (!email && !phone) {
      toast.error("Informe pelo menos um meio de contato (email ou telefone)");
      return;
    }

    // Validate email if provided
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Email inválido");
      return;
    }

    setSubmitting(true);

    try {
      // Clean phone number for storage
      const cleanPhone = phone.replace(/\D/g, "");

      const { error } = await supabase.from("leads").insert({
        form_id: form.id,
        user_id: form.user_id,
        name: name.trim(),
        email: email.trim() || null,
        phone: cleanPhone || null,
        platform: form.platform,
        consent_given: true,
        consent_date: new Date().toISOString(),
        source: window.location.href,
      });

      if (error) {
        throw error;
      }

      setSubmitted(true);
    } catch (err) {
      console.error("Submit error:", err);
      toast.error("Erro ao enviar cadastro. Tente novamente.");
    }

    setSubmitting(false);
  };

  const getPlatformIcon = () => {
    switch (form?.platform) {
      case "whatsapp":
        return <MessageCircle className="h-6 w-6 text-green-500" />;
      case "telegram":
        return <Send className="h-6 w-6 text-blue-500" />;
      case "email":
        return <Mail className="h-6 w-6 text-orange-500" />;
      default:
        return <MessageCircle className="h-6 w-6" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
        <Card className="max-w-md w-full">
          <CardContent className="text-center py-12">
            <h2 className="text-xl font-semibold mb-2">Formulário não disponível</h2>
            <p className="text-muted-foreground">{error || "Este formulário não existe ou foi desativado."}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
        <Card className="max-w-md w-full">
          <CardContent className="text-center py-12">
            <CheckCircle className="h-16 w-16 mx-auto mb-4 text-green-500" />
            <h2 className="text-2xl font-semibold mb-4">Cadastro realizado!</h2>
            <p className="text-muted-foreground">
              {form.thank_you_message || "Obrigado por se cadastrar!"}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">{getPlatformIcon()}</div>
          <CardTitle className="text-2xl">{form.title}</CardTitle>
          {form.description && (
            <CardDescription className="text-base mt-2">{form.description}</CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Nome *</label>
              <Input
                placeholder="Seu nome completo"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">
                {form.platform === "email" ? "Email *" : "Email"}
              </label>
              <Input
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required={form.platform === "email"}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">
                {form.platform === "whatsapp" || form.platform === "telegram" ? "Telefone *" : "Telefone"}
              </label>
              <Input
                placeholder="(00) 00000-0000"
                value={phone}
                onChange={handlePhoneChange}
                required={form.platform === "whatsapp" || form.platform === "telegram"}
              />
            </div>

            <div className="flex items-start space-x-3 py-2">
              <Checkbox
                id="consent"
                checked={consent}
                onCheckedChange={(checked) => setConsent(checked === true)}
              />
              <label htmlFor="consent" className="text-sm text-muted-foreground cursor-pointer">
                Concordo em receber comunicações via {form.platform} e autorizo o uso dos meus dados
                conforme a política de privacidade.
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Enviando...
                </>
              ) : (
                "Cadastrar"
              )}
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              Seus dados estão protegidos e não serão compartilhados com terceiros.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
