-- Table for opt-in landing pages/forms
CREATE TABLE public.opt_in_forms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  platform TEXT NOT NULL DEFAULT 'whatsapp',
  thank_you_message TEXT DEFAULT 'Obrigado por se cadastrar!',
  is_active BOOLEAN DEFAULT true,
  total_leads INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Table for leads captured via opt-in forms
CREATE TABLE public.leads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  form_id UUID REFERENCES public.opt_in_forms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  name TEXT,
  email TEXT,
  phone TEXT,
  platform TEXT NOT NULL DEFAULT 'whatsapp',
  consent_given BOOLEAN DEFAULT true,
  consent_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  ip_address TEXT,
  source TEXT,
  status TEXT DEFAULT 'active',
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.opt_in_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- RLS Policies for opt_in_forms
CREATE POLICY "Users can view own forms" ON public.opt_in_forms
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own forms" ON public.opt_in_forms
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own forms" ON public.opt_in_forms
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own forms" ON public.opt_in_forms
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Public can view active forms by slug" ON public.opt_in_forms
  FOR SELECT USING (is_active = true);

-- RLS Policies for leads
CREATE POLICY "Users can view own leads" ON public.leads
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create leads" ON public.leads
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update own leads" ON public.leads
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own leads" ON public.leads
  FOR DELETE USING (auth.uid() = user_id);

-- Admins can view all
CREATE POLICY "Admins can view all forms" ON public.opt_in_forms
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view all leads" ON public.leads
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger to update lead count
CREATE OR REPLACE FUNCTION public.update_form_lead_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.opt_in_forms SET total_leads = total_leads + 1 WHERE id = NEW.form_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.opt_in_forms SET total_leads = total_leads - 1 WHERE id = OLD.form_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER update_form_lead_count_trigger
AFTER INSERT OR DELETE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.update_form_lead_count();

-- Trigger for updated_at
CREATE TRIGGER update_opt_in_forms_updated_at
BEFORE UPDATE ON public.opt_in_forms
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_leads_updated_at
BEFORE UPDATE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();