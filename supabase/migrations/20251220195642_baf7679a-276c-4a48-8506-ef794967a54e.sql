-- Criar função para buscar perfil e role pelo código de acesso (bypass RLS)
CREATE OR REPLACE FUNCTION public.get_user_by_code(p_code text)
RETURNS TABLE (
  user_id uuid,
  user_code text,
  is_approved boolean,
  is_blocked boolean,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id as user_id,
    p.user_code,
    COALESCE(p.is_approved, false) as is_approved,
    COALESCE(p.is_blocked, false) as is_blocked,
    COALESCE(ur.role::text, 'user') as role
  FROM profiles p
  LEFT JOIN user_roles ur ON ur.user_id = p.id
  WHERE p.user_code = p_code
  LIMIT 1;
END;
$$;