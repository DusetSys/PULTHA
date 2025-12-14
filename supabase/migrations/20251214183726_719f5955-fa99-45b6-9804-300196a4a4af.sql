-- Remover constraint antiga e criar nova com todas as plataformas
ALTER TABLE social_accounts DROP CONSTRAINT social_accounts_platform_check;

ALTER TABLE social_accounts ADD CONSTRAINT social_accounts_platform_check 
CHECK (platform = ANY (ARRAY[
  'whatsapp'::text, 
  'telegram'::text, 
  'instagram'::text, 
  'facebook'::text, 
  'twitter'::text, 
  'tiktok'::text, 
  'youtube'::text, 
  'google'::text, 
  'microsoft'::text,
  'messenger'::text,
  'discord'::text,
  'capcut'::text,
  'threads'::text,
  'viber'::text,
  'linkedin'::text
]));