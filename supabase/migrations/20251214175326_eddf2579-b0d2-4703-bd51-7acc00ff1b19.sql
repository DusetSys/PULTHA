
-- Tabela de códigos de referência
CREATE TABLE public.referral_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  max_uses integer DEFAULT 10,
  current_uses integer DEFAULT 0,
  is_active boolean DEFAULT true,
  expires_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Tabela de aprovação de usuários pendentes
CREATE TABLE public.pending_user_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  referral_code_id uuid REFERENCES public.referral_codes(id),
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamp with time zone,
  rejection_reason text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Adicionar coluna is_approved na profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_approved boolean DEFAULT false;

-- Enable RLS
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_user_approvals ENABLE ROW LEVEL SECURITY;

-- Políticas para referral_codes
CREATE POLICY "Admins can manage referral codes"
ON public.referral_codes FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can view active referral codes for validation"
ON public.referral_codes FOR SELECT
USING (is_active = true);

-- Políticas para pending_user_approvals
CREATE POLICY "Admins can manage approvals"
ON public.pending_user_approvals FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their own approval status"
ON public.pending_user_approvals FOR SELECT
USING (auth.uid() = user_id);

-- Função para validar código de referência
CREATE OR REPLACE FUNCTION public.validate_referral_code(p_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code_id uuid;
BEGIN
  SELECT id INTO v_code_id
  FROM referral_codes
  WHERE code = p_code
    AND is_active = true
    AND current_uses < max_uses
    AND (expires_at IS NULL OR expires_at > now());
  
  RETURN v_code_id;
END;
$$;

-- Função para usar código de referência
CREATE OR REPLACE FUNCTION public.use_referral_code(p_code_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE referral_codes
  SET current_uses = current_uses + 1,
      updated_at = now()
  WHERE id = p_code_id;
END;
$$;

-- Função para aprovar usuário
CREATE OR REPLACE FUNCTION public.approve_user(p_user_id uuid, p_admin_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Atualizar aprovação pendente
  UPDATE pending_user_approvals
  SET status = 'approved',
      reviewed_by = p_admin_id,
      reviewed_at = now(),
      updated_at = now()
  WHERE user_id = p_user_id;
  
  -- Atualizar perfil
  UPDATE profiles
  SET is_approved = true,
      updated_at = now()
  WHERE id = p_user_id;
END;
$$;

-- Função para rejeitar usuário
CREATE OR REPLACE FUNCTION public.reject_user(p_user_id uuid, p_admin_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE pending_user_approvals
  SET status = 'rejected',
      reviewed_by = p_admin_id,
      reviewed_at = now(),
      rejection_reason = p_reason,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;

-- Atualizar handle_new_user para criar aprovação pendente
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_code TEXT;
  referral_code_id uuid;
BEGIN
  SELECT generate_user_code() INTO new_code;
  
  -- Primeiro usuário (0000000) é admin e aprovado automaticamente
  IF new_code = '0000000' THEN
    INSERT INTO public.profiles (id, user_code, email, is_approved)
    VALUES (NEW.id, new_code, NEW.email, true);
    
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.profiles (id, user_code, email, is_approved)
    VALUES (NEW.id, new_code, NEW.email, false);
    
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'user');
    
    -- Buscar código de referência dos metadados
    referral_code_id := (NEW.raw_user_meta_data->>'referral_code_id')::uuid;
    
    -- Criar aprovação pendente
    INSERT INTO public.pending_user_approvals (user_id, referral_code_id, status)
    VALUES (NEW.id, referral_code_id, 'pending');
    
    -- Incrementar uso do código
    IF referral_code_id IS NOT NULL THEN
      PERFORM use_referral_code(referral_code_id);
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Criar código de referência padrão para o admin
INSERT INTO public.referral_codes (code, max_uses, is_active)
VALUES ('ADMIN2024', 1000, true)
ON CONFLICT (code) DO NOTHING;
