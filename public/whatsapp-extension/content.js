// Badaro WhatsApp Auto Send Extension v3.1
// Auto-send sem depender de BroadcastChannel para navegação

(function() {
  'use strict';

  const VERSION = '3.1.0';
  let broadcastChannel = null;

  // ===== BROADCAST CHANNEL SETUP =====
  function setupBroadcastChannel() {
    try {
      broadcastChannel = new BroadcastChannel('badaro_whatsapp_channel');
      broadcastChannel.onmessage = handleBroadcastMessage;
      console.log('[Badaro Extension] BroadcastChannel conectado');
    } catch (e) {
      console.log('[Badaro Extension] BroadcastChannel não suportado');
    }
  }

  setupBroadcastChannel();

  function handleBroadcastMessage(event) {
    const data = event.data;
    if (!data?.type) return;

    console.log('[Badaro Extension] Mensagem recebida:', data.type);

    switch (data.type) {
      case 'BADARO_CLOSE_TAB':
        console.log('[Badaro Extension] Fechando aba...');
        window.close();
        break;
      case 'BADARO_PING':
        sendBroadcast({ type: 'BADARO_PONG', version: VERSION });
        break;
    }
  }

  function sendBroadcast(data) {
    // Tentar reconectar se necessário
    if (!broadcastChannel) {
      setupBroadcastChannel();
    }

    try {
      if (broadcastChannel) {
        broadcastChannel.postMessage(data);
        console.log('[Badaro Extension] Broadcast enviado:', data.type);
      }
    } catch (e) {
      console.log('[Badaro Extension] Erro ao enviar broadcast:', e);
      // Tentar reconectar e enviar novamente
      setupBroadcastChannel();
      try {
        broadcastChannel?.postMessage(data);
      } catch (e2) {}
    }

    // Also try opener
    if (window.opener && !window.opener.closed) {
      try {
        window.opener.postMessage(data, '*');
      } catch (e) {}
    }
  }

  // ===== DETECÇÃO DA EXTENSÃO =====
  document.documentElement.setAttribute('data-badaro-extension', 'installed');
  document.documentElement.setAttribute('data-badaro-version', VERSION);

  // ===== CONFIRMAÇÃO =====
  function sendConfirmation(status, message, phoneNum) {
    const data = {
      type: 'BADARO_SEND_CONFIRMATION',
      status: status,
      message: message,
      phone: phoneNum,
      timestamp: Date.now()
    };
    console.log('[Badaro Extension] Enviando confirmação:', data);
    sendBroadcast(data);
  }

  function notifyReady() {
    const data = {
      type: 'BADARO_EXTENSION_READY',
      version: VERSION,
      url: window.location.href,
      timestamp: Date.now()
    };
    console.log('[Badaro Extension] Notificando READY');
    sendBroadcast(data);
  }

  // ===== AUTO-ENVIO =====
  // SEMPRE tenta auto-enviar se tem phone e text na URL
  const urlParams = new URLSearchParams(window.location.search);
  const phone = urlParams.get('phone') || '';
  const text = urlParams.get('text') || '';
  const hasPhone = phone.length > 0;
  const hasText = text.length > 0;

  console.log('[Badaro Extension v' + VERSION + '] URL params - phone:', phone, 'hasText:', hasText);

  if (!hasPhone || !hasText) {
    console.log('[Badaro Extension] Modo standby - sem phone/text na URL');
    if (document.readyState === 'complete') {
      setTimeout(notifyReady, 500);
    } else {
      window.addEventListener('load', () => setTimeout(notifyReady, 500));
    }
    return;
  }

  console.log('[Badaro Extension] Auto-envio ATIVADO para:', phone);

  let attempts = 0;
  const maxAttempts = 25; // 25 segundos
  let messageSent = false;

  function findAndClickSendButton() {
    if (messageSent) return;
    
    if (attempts >= maxAttempts) {
      console.log('[Badaro Extension] Timeout após', maxAttempts, 'tentativas');
      sendConfirmation('timeout', 'Tempo limite', phone);
      showNotification('⏱ Timeout', 'error');
      return;
    }

    attempts++;
    console.log('[Badaro Extension] Tentativa', attempts, 'de', maxAttempts);

    // Verifica número inválido PRIMEIRO
    const invalidPopup = document.querySelector('[data-testid="popup-controls-ok"]');
    const pageText = document.body?.innerText?.toLowerCase() || '';
    const isInvalid = invalidPopup || 
                      pageText.includes('número de telefone compartilhado') ||
                      pageText.includes('phone number shared via url is invalid');

    if (isInvalid) {
      console.log('[Badaro Extension] Número inválido detectado');
      sendConfirmation('invalid_number', 'Número inválido', phone);
      showNotification('✗ Inválido', 'error');
      messageSent = true;
      return;
    }

    // Procura botão de enviar
    const sendSelectors = [
      'button[data-testid="compose-btn-send"]',
      'span[data-testid="send"]',
      'span[data-icon="send"]',
      '[data-icon="send"]',
      'button[aria-label="Enviar"]',
      'button[aria-label="Send"]'
    ];

    for (const selector of sendSelectors) {
      const btn = document.querySelector(selector);
      if (btn) {
        // Verificar se há texto na caixa de mensagem
        const msgBox = document.querySelector('[data-testid="conversation-compose-box-input"]') ||
                       document.querySelector('div[contenteditable="true"][data-tab="10"]') ||
                       document.querySelector('div[contenteditable="true"]');
        
        const hasContent = msgBox && msgBox.textContent?.trim().length > 0;
        console.log('[Badaro Extension] Botão encontrado, hasContent:', hasContent);
        
        if (hasContent) {
          try {
            btn.click();
            messageSent = true;
            console.log('[Badaro Extension] ✓ Mensagem enviada para:', phone);
            sendConfirmation('success', 'Enviado', phone);
            showNotification('✓ Enviado', 'success');
            return;
          } catch (e) {
            console.log('[Badaro Extension] Erro ao clicar:', e);
          }
        }
      }
    }

    setTimeout(findAndClickSendButton, 1000);
  }

  function showNotification(msg, type) {
    const old = document.querySelector('.badaro-notif');
    if (old) old.remove();

    const div = document.createElement('div');
    div.className = 'badaro-notif';
    div.style.cssText = `
      position:fixed;top:10px;right:10px;padding:12px 20px;
      background:${type === 'success' ? '#22c55e' : '#ef4444'};
      color:white;border-radius:8px;font-family:sans-serif;
      font-size:13px;font-weight:bold;z-index:999999;
      box-shadow:0 4px 12px rgba(0,0,0,0.3);
    `;
    div.textContent = msg;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 2000);
  }

  // Inicia auto-envio após page load
  function startAutoSend() {
    console.log('[Badaro Extension] Iniciando auto-envio em 2s...');
    setTimeout(findAndClickSendButton, 2000);
  }

  if (document.readyState === 'complete') {
    startAutoSend();
  } else {
    window.addEventListener('load', startAutoSend);
  }

})();
