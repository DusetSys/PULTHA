// Badaro WhatsApp Auto Send Extension v4.0
// Reutilização de aba via navegação interna

(function() {
  'use strict';

  const VERSION = '4.0.0';
  let broadcastChannel = null;

  // ===== BROADCAST CHANNEL SETUP =====
  function setupBroadcastChannel() {
    try {
      if (broadcastChannel) {
        broadcastChannel.close();
      }
      broadcastChannel = new BroadcastChannel('badaro_whatsapp_channel');
      broadcastChannel.onmessage = handleBroadcastMessage;
      console.log('[Badaro Extension v' + VERSION + '] BroadcastChannel conectado');
    } catch (e) {
      console.log('[Badaro Extension] BroadcastChannel não suportado');
    }
  }

  setupBroadcastChannel();

  // ===== WINDOW MESSAGE SETUP (cross-origin) =====
  // A comunicação do app para o WhatsApp precisa ser via postMessage (origens diferentes)
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data?.type) return;

    // Aceita comandos apenas do opener (quando existir)
    if (window.opener && event.source !== window.opener) return;

    console.log('[Badaro Extension] postMessage recebido:', data.type);

    if (data.type === 'BADARO_NAVIGATE_SEND') {
      navigateToNumber(data.phone, data.message);
    }

    if (data.type === 'BADARO_CLOSE_TAB') {
      console.log('[Badaro Extension] Fechando aba via postMessage...');
      window.close();
    }
  });

  function handleBroadcastMessage(event) {
    const data = event.data;
    if (!data?.type) return;

    console.log('[Badaro Extension] Comando recebido:', data.type);

    switch (data.type) {
      case 'BADARO_NAVIGATE_SEND':
        // Navegar para novo número na mesma aba
        navigateToNumber(data.phone, data.message);
        break;
      case 'BADARO_CLOSE_TAB':
        console.log('[Badaro Extension] Fechando aba...');
        window.close();
        break;
      case 'BADARO_PING':
        sendBroadcast({ type: 'BADARO_PONG', version: VERSION });
        break;
    }
  }

  function navigateToNumber(phone, message) {
    console.log('[Badaro Extension] Navegando para:', phone);
    const encodedMessage = encodeURIComponent(message);
    // Navega na mesma aba - o script será recarregado e auto-enviará
    window.location.href = `https://web.whatsapp.com/send?phone=${phone}&text=${encodedMessage}`;
  }

  function sendBroadcast(data) {
    // Reconectar se necessário
    if (!broadcastChannel) {
      setupBroadcastChannel();
    }

    try {
      if (broadcastChannel) {
        broadcastChannel.postMessage(data);
        console.log('[Badaro Extension] Broadcast enviado:', data.type, data.phone || '');
      }
    } catch (e) {
      console.log('[Badaro Extension] Erro broadcast, reconectando...');
      setupBroadcastChannel();
      try {
        broadcastChannel?.postMessage(data);
      } catch (e2) {}
    }

    // Também tentar via opener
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
  function sendConfirmation(status, phoneNum) {
    const data = {
      type: 'BADARO_SEND_CONFIRMATION',
      status: status,
      phone: phoneNum,
      timestamp: Date.now()
    };
    console.log('[Badaro Extension] Confirmação:', status, phoneNum);
    sendBroadcast(data);
  }

  function notifyReady() {
    sendBroadcast({
      type: 'BADARO_EXTENSION_READY',
      version: VERSION,
      timestamp: Date.now()
    });
  }

  // ===== AUTO-ENVIO =====
  const urlParams = new URLSearchParams(window.location.search);
  const phone = urlParams.get('phone') || '';
  const text = urlParams.get('text') || '';

  if (!phone || !text) {
    console.log('[Badaro Extension v' + VERSION + '] Standby - aguardando comandos');
    setTimeout(notifyReady, 1000);
    return;
  }

  console.log('[Badaro Extension v' + VERSION + '] Auto-envio para:', phone);

  let attempts = 0;
  const maxAttempts = 20;
  let messageSent = false;

  function findAndClickSendButton() {
    if (messageSent) return;
    
    if (attempts >= maxAttempts) {
      console.log('[Badaro Extension] Timeout');
      sendConfirmation('timeout', phone);
      showNotification('⏱ Timeout', 'error');
      return;
    }

    attempts++;

    // Verifica número inválido
    const invalidPopup = document.querySelector('[data-testid="popup-controls-ok"]');
    const pageText = document.body?.innerText?.toLowerCase() || '';
    const isInvalid = invalidPopup || 
                      pageText.includes('número de telefone compartilhado') ||
                      pageText.includes('phone number shared via url is invalid');

    if (isInvalid) {
      console.log('[Badaro Extension] Número inválido');
      sendConfirmation('invalid_number', phone);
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
        const msgBox = document.querySelector('[data-testid="conversation-compose-box-input"]') ||
                       document.querySelector('div[contenteditable="true"][data-tab="10"]') ||
                       document.querySelector('div[contenteditable="true"]');
        
        if (msgBox && msgBox.textContent?.trim().length > 0) {
          try {
            btn.click();
            messageSent = true;
            console.log('[Badaro Extension] ✓ Enviado:', phone);
            sendConfirmation('success', phone);
            showNotification('✓ Enviado', 'success');
            return;
          } catch (e) {
            console.log('[Badaro Extension] Erro click:', e);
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

  // Inicia auto-envio
  if (document.readyState === 'complete') {
    setTimeout(findAndClickSendButton, 2000);
  } else {
    window.addEventListener('load', () => setTimeout(findAndClickSendButton, 2000));
  }

})();
