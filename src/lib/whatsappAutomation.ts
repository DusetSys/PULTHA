import { supabase } from "@/integrations/supabase/client";

function isLikelyAuthError(err: unknown) {
  const msg = String((err as any)?.message || "");
  return (
    msg.includes("401") ||
    msg.toLowerCase().includes("jwt") ||
    msg.toLowerCase().includes("session") ||
    msg.toLowerCase().includes("sess")
  );
}

async function getValidAccessToken(): Promise<string | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.access_token) return sessionData.session.access_token;

  const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
  if (refreshError) return null;
  return refreshData.session?.access_token ?? null;
}

/**
 * Invoca a função "whatsapp-automation" sempre com Authorization válido.
 * Faz 1 refresh + retry automático se detectar erro de auth.
 */
export async function invokeWhatsAppAutomation<T = any>(
  body: Record<string, any>
): Promise<{ data: T | null; error: any | null }> {
  let token = await getValidAccessToken();
  if (!token) {
    return { data: null, error: new Error("Sessão expirada") };
  }

  let res = await supabase.functions.invoke<T>("whatsapp-automation", {
    body,
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.error && isLikelyAuthError(res.error)) {
    token = await getValidAccessToken();
    if (!token) return { data: res.data ?? null, error: res.error };

    res = await supabase.functions.invoke<T>("whatsapp-automation", {
      body,
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  return { data: (res.data as any) ?? null, error: res.error ?? null };
}
