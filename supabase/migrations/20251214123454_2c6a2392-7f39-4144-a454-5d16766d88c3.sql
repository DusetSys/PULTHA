
-- Create payment_methods table for admin to configure accepted payment methods
CREATE TABLE public.payment_methods (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- pix, stripe, zelle, deposit, wise, bank_transfer
  is_active BOOLEAN DEFAULT true,
  instructions TEXT,
  account_details JSONB DEFAULT '{}',
  icon TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

-- Anyone can view active payment methods
CREATE POLICY "Anyone can view active payment methods"
ON public.payment_methods
FOR SELECT
USING (is_active = true);

-- Only admins can manage payment methods
CREATE POLICY "Admins can manage payment methods"
ON public.payment_methods
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create trigger for updated_at
CREATE TRIGGER update_payment_methods_updated_at
BEFORE UPDATE ON public.payment_methods
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default payment methods
INSERT INTO public.payment_methods (name, type, instructions, icon, sort_order) VALUES
('PIX', 'pix', 'Escaneie o QR Code ou copie a chave PIX para realizar o pagamento.', 'qr-code', 1),
('Stripe (Cartão)', 'stripe', 'Pagamento seguro com cartão de crédito ou débito.', 'credit-card', 2),
('Zelle', 'zelle', 'Envie o pagamento via Zelle para o email configurado.', 'send', 3),
('Depósito Bancário', 'deposit', 'Realize o depósito na conta bancária e envie o comprovante.', 'building', 4),
('Wise', 'wise', 'Transferência internacional via Wise (TransferWise).', 'globe', 5),
('Transferência Bancária', 'bank_transfer', 'Transferência TED/DOC para a conta bancária.', 'arrow-right-left', 6);
