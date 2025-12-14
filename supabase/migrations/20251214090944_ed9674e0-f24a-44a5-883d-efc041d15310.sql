-- Create table for system configurations
CREATE TABLE public.system_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text,
  description text,
  updated_at timestamp with time zone DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.system_configs ENABLE ROW LEVEL SECURITY;

-- Only admins can view configs
CREATE POLICY "Admins can view configs"
ON public.system_configs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Only admins can insert configs
CREATE POLICY "Admins can insert configs"
ON public.system_configs
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Only admins can update configs
CREATE POLICY "Admins can update configs"
ON public.system_configs
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Only admins can delete configs
CREATE POLICY "Admins can delete configs"
ON public.system_configs
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));