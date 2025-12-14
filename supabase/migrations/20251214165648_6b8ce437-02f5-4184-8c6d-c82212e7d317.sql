-- Expand allowed platforms for social_accounts to incluir Google e Microsoft
ALTER TABLE public.social_accounts
  DROP CONSTRAINT IF EXISTS social_accounts_platform_check;

ALTER TABLE public.social_accounts
  ADD CONSTRAINT social_accounts_platform_check
  CHECK (platform IN (
    'whatsapp',
    'telegram',
    'instagram',
    'facebook',
    'twitter',
    'tiktok',
    'youtube',
    'google',
    'microsoft'
  ));