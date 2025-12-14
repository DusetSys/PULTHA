-- Create table for virtual number purchase history
CREATE TABLE public.virtual_number_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  provider TEXT NOT NULL DEFAULT 'fivesim',
  order_id TEXT NOT NULL,
  phone_number TEXT,
  country TEXT,
  service TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  sms_code TEXT,
  sms_text TEXT,
  price NUMERIC,
  currency TEXT DEFAULT 'USD',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Enable RLS
ALTER TABLE public.virtual_number_orders ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own orders"
ON public.virtual_number_orders
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own orders"
ON public.virtual_number_orders
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own orders"
ON public.virtual_number_orders
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own orders"
ON public.virtual_number_orders
FOR DELETE
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_virtual_number_orders_updated_at
BEFORE UPDATE ON public.virtual_number_orders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();