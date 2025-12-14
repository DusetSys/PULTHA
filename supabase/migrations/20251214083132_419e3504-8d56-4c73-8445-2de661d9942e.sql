-- Fix function search path for generate_user_code
CREATE OR REPLACE FUNCTION public.generate_user_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_val INTEGER;
BEGIN
  SELECT nextval('public.user_code_seq') INTO next_val;
  RETURN LPAD(next_val::TEXT, 7, '0');
END;
$$;