-- Add custom fields to opt_in_forms
ALTER TABLE public.opt_in_forms 
ADD COLUMN custom_fields JSONB DEFAULT '[]',
ADD COLUMN welcome_email_enabled BOOLEAN DEFAULT false,
ADD COLUMN welcome_email_subject TEXT DEFAULT 'Bem-vindo!',
ADD COLUMN welcome_email_body TEXT,
ADD COLUMN from_email TEXT DEFAULT 'noreply@badaro.system',
ADD COLUMN from_name TEXT DEFAULT 'BADARO';

-- Add custom_data to leads for storing custom field values
ALTER TABLE public.leads
ADD COLUMN custom_data JSONB DEFAULT '{}';