-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Allow public lookup for login" ON public.profiles;

-- Create a security definer function for user_code lookup only
CREATE OR REPLACE FUNCTION public.lookup_user_by_code(p_code text)
RETURNS TABLE(user_id uuid, is_approved boolean, is_blocked boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, is_approved, is_blocked 
  FROM public.profiles 
  WHERE user_code = p_code
$$;

-- Create a more restrictive policy that only allows users to see their own profile
-- The public lookup will be done through the security definer function instead
CREATE POLICY "Users can only view own profile for login"
ON public.profiles
FOR SELECT
USING (auth.uid() = id);