-- Tabela para scripts de automação por plataforma
CREATE TABLE public.platform_scripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL,
  script_name TEXT NOT NULL,
  script_content TEXT NOT NULL,
  selectors JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT true,
  version TEXT DEFAULT '1.0',
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(platform, script_name, version)
);

-- Tabela para números inválidos detectados
CREATE TABLE public.invalid_numbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  phone TEXT NOT NULL,
  platform TEXT NOT NULL,
  detected_at TIMESTAMPTZ DEFAULT now(),
  source_campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  reason TEXT,
  auto_removed BOOLEAN DEFAULT false,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  UNIQUE(user_id, phone, platform)
);

-- Tabela para sessões de disparo ativas
CREATE TABLE public.send_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  status TEXT DEFAULT 'idle',
  current_account_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  total_to_send INTEGER DEFAULT 0,
  total_sent INTEGER DEFAULT 0,
  total_failed INTEGER DEFAULT 0,
  invalid_detected INTEGER DEFAULT 0,
  started_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ,
  settings JSONB DEFAULT '{}'::jsonb,
  activity_log JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- RLS para platform_scripts (todos podem ler, apenas admin pode modificar)
ALTER TABLE public.platform_scripts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active scripts"
ON public.platform_scripts FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins can manage scripts"
ON public.platform_scripts FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS para invalid_numbers
ALTER TABLE public.invalid_numbers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own invalid numbers"
ON public.invalid_numbers FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own invalid numbers"
ON public.invalid_numbers FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own invalid numbers"
ON public.invalid_numbers FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "System can insert invalid numbers"
ON public.invalid_numbers FOR INSERT
WITH CHECK (true);

-- RLS para send_sessions
ALTER TABLE public.send_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sessions"
ON public.send_sessions FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own sessions"
ON public.send_sessions FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own sessions"
ON public.send_sessions FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own sessions"
ON public.send_sessions FOR DELETE
USING (auth.uid() = user_id);

-- Trigger para updated_at
CREATE TRIGGER update_platform_scripts_updated_at
BEFORE UPDATE ON public.platform_scripts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_send_sessions_updated_at
BEFORE UPDATE ON public.send_sessions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Habilitar Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.send_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.invalid_numbers;

-- Inserir scripts padrão do WhatsApp (baseados no DusetSocialMarketing)
INSERT INTO public.platform_scripts (platform, script_name, script_content, selectors, description) VALUES
('whatsapp', 'initiate_sender', 
'var input = document.querySelector(''[data-testid="chat-list-search"]'');
if(input) {
  input.focus();
  var nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  nativeInputValueSetter.call(input, phone);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}
return false;',
'{"searchInput": "[data-testid=\"chat-list-search\"]", "chatItem": "[data-testid=\"cell-frame-container\"]"}',
'Inicia busca por contato no WhatsApp Web'),

('whatsapp', 'initiate_message',
'var messageBox = document.querySelector(''[data-testid="conversation-compose-box-input"]'');
if(messageBox) {
  messageBox.focus();
  var nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  nativeInputValueSetter.call(messageBox, message);
  messageBox.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}
return false;',
'{"messageBox": "[data-testid=\"conversation-compose-box-input\"]"}',
'Prepara mensagem no campo de texto'),

('whatsapp', 'click_send',
'var sendButton = document.querySelector(''[data-testid="send"]'');
if(sendButton) {
  sendButton.click();
  return true;
}
return false;',
'{"sendButton": "[data-testid=\"send\"]"}',
'Clica no botão de enviar'),

('whatsapp', 'is_invalid',
'var popup = document.querySelector(''[data-testid="popup-contents"]'');
if(popup) {
  var text = popup.innerText || popup.textContent;
  var invalidIndicators = ["número de telefone inválido", "invalid phone number", "não está registrado", "not registered"];
  return invalidIndicators.some(indicator => text.toLowerCase().includes(indicator.toLowerCase()));
}
return false;',
'{"popup": "[data-testid=\"popup-contents\"]"}',
'Detecta se número é inválido'),

('whatsapp', 'close_invalid',
'var closeBtn = document.querySelector(''[data-testid="popup-controls-ok"]'');
if(closeBtn) {
  closeBtn.click();
  return true;
}
return false;',
'{"closeButton": "[data-testid=\"popup-controls-ok\"]"}',
'Fecha popup de número inválido'),

('whatsapp', 'is_logged_in',
'var app = document.querySelector(''[data-testid="chat-list"]'');
return app !== null;',
'{"chatList": "[data-testid=\"chat-list\"]"}',
'Verifica se usuário está logado'),

('whatsapp', 'caption_sender',
'var captionBox = document.querySelector(''[data-testid="media-caption-input-container"] [contenteditable="true"]'');
if(captionBox) {
  captionBox.focus();
  document.execCommand("insertText", false, caption);
  return true;
}
return false;',
'{"captionBox": "[data-testid=\"media-caption-input-container\"] [contenteditable=\"true\"]"}',
'Adiciona legenda em mídia');

-- Scripts para Telegram
INSERT INTO public.platform_scripts (platform, script_name, script_content, selectors, description) VALUES
('telegram', 'initiate_sender',
'var searchInput = document.querySelector(''.input-search input'');
if(searchInput) {
  searchInput.focus();
  searchInput.value = username;
  searchInput.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}
return false;',
'{"searchInput": ".input-search input"}',
'Inicia busca por contato no Telegram Web'),

('telegram', 'initiate_message',
'var messageInput = document.querySelector(''.input-message-input'');
if(messageInput) {
  messageInput.focus();
  messageInput.innerHTML = message;
  messageInput.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}
return false;',
'{"messageInput": ".input-message-input"}',
'Prepara mensagem no Telegram'),

('telegram', 'click_send',
'var sendButton = document.querySelector(''.btn-send'');
if(sendButton) {
  sendButton.click();
  return true;
}
return false;',
'{"sendButton": ".btn-send"}',
'Envia mensagem no Telegram'),

('telegram', 'is_logged_in',
'var chats = document.querySelector(''.chats-container'');
return chats !== null;',
'{"chatsContainer": ".chats-container"}',
'Verifica login no Telegram');

-- Índices para performance
CREATE INDEX idx_invalid_numbers_user_platform ON public.invalid_numbers(user_id, platform);
CREATE INDEX idx_send_sessions_user_status ON public.send_sessions(user_id, status);
CREATE INDEX idx_send_sessions_campaign ON public.send_sessions(campaign_id);
CREATE INDEX idx_platform_scripts_platform ON public.platform_scripts(platform, is_active);