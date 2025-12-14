-- Add email column to profiles
ALTER TABLE public.profiles ADD COLUMN email text;

-- Update trigger to store email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  new_code TEXT;
BEGIN
  SELECT generate_user_code() INTO new_code;
  
  INSERT INTO public.profiles (id, user_code, email)
  VALUES (NEW.id, new_code, NEW.email);
  
  -- Primeiro usuário (0000000) é admin
  IF new_code = '0000000' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'user');
  END IF;
  
  RETURN NEW;
END;
$$;