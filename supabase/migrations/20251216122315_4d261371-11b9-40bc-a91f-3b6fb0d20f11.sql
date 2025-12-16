-- Drop and recreate the lookup function to include email for authentication
DROP FUNCTION IF EXISTS public.lookup_user_by_code(text);

CREATE FUNCTION public.lookup_user_by_code(p_code text)
RETURNS TABLE(user_id uuid, email text, is_approved boolean, is_blocked boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, email, is_approved, is_blocked 
  FROM public.profiles 
  WHERE user_code = p_code
$$;