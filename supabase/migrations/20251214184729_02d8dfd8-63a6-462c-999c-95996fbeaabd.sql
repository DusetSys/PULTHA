-- Atualizar constraint para incluir LinkedIn, Tumblr e Quora
ALTER TABLE social_accounts DROP CONSTRAINT IF EXISTS social_accounts_platform_check;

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
  'linkedin'::text,
  'pinterest'::text,
  'snapchat'::text,
  'wechat'::text,
  'reddit'::text,
  'twitch'::text,
  'spotify'::text,
  'tumblr'::text,
  'quora'::text
]));