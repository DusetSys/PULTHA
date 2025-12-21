// Badaro WhatsApp Auto Send Extension v3.0
// Comunicação via BroadcastChannel para envio em massa

(function() {
  'use strict';

  const VERSION = '3.0.0';
  let broadcastChannel = null;

  // ===== BROADCAST CHANNEL SETUP =====
  try {
    broadcastChannel = new BroadcastChannel('badaro_whatsapp_channel');
    broadcastChannel.onmessage = handleBroadcastMessage;
    console.log('[Badaro Extension] BroadcastChannel conectado');
  } catch (e) {
    console.log('[Badaro Extension] BroadcastChannel não suportado');
  }

  function handleBroadcastMessage(event) {
    const data = event.data;
    if (!data?.type) return;

    console.log('[Badaro Extension] Mensagem recebida:', data.type);

    switch (data.type) {
      case 'BADARO_NAVIGATE_SEND':
        navigateAndSend(data.phone, data.message);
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

  function sendBroadcast(data) {
    try {
      if (broadcastChannel) {
        broadcastChannel.postMessage(data);
      }
    } catch (e) {
      console.log('[Badaro Extension] Erro ao enviar broadcast:', e);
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

  // ===== NAVIGATION AND SEND =====
  function navigateAndSend(phone, message) {
    console.log('[Badaro Extension] Navegando para:', phone);
    const encodedMessage = encodeURIComponent(message);
    const waUrl = `https://web.whatsapp.com/send?phone=${phone}&text=${encodedMessage}&autosend=true`;
    window.location.href = waUrl;
  }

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
  const urlParams = new URLSearchParams(window.location.search);
  const hasPhone = urlParams.has('phone');
  const hasText = urlParams.has('text');
  const autoSend = urlParams.has('autosend') || (hasPhone && hasText);
  const phone = urlParams.get('phone') || '';

  if (!autoSend) {
    console.log('[Badaro Extension v' + VERSION + '] Modo standby - aguardando comandos');
    if (document.readyState === 'complete') {
      setTimeout(notifyReady, 500);
    } else {
      window.addEventListener('load', () => setTimeout(notifyReady, 500));
    }
    return;
  }

  console.log('[Badaro Extension v' + VERSION + '] Auto-envio para:', phone);

  let attempts = 0;
  const maxAttempts = 30; // 30 segundos
  let messageSent = false;

  function findAndClickSendButton() {
    if (messageSent) return;
    
    if (attempts >= maxAttempts) {
      console.log('[Badaro Extension] Timeout');
      sendConfirmation('error', 'Tempo limite', phone);
      showNotification('⏱ Timeout', 'error');
      setTimeout(notifyReady, 500);
      return;
    }

    attempts++;

    // Verifica número inválido PRIMEIRO
    const invalidPopup = document.querySelector('[data-testid="popup-controls-ok"]');
    const pageText = document.body?.innerText?.toLowerCase() || '';
    const isInvalid = invalidPopup || 
                      pageText.includes('número de telefone compartilhado') ||
                      pageText.includes('phone number shared via url is invalid');

    if (isInvalid) {
      console.log('[Badaro Extension] Número inválido');
      sendConfirmation('invalid_number', 'Número inválido', phone);
      showNotification('✗ Inválido', 'error');
      messageSent = true;
      setTimeout(notifyReady, 500);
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
                       document.querySelector('div[contenteditable="true"]');
        
        if (msgBox && msgBox.textContent?.trim().length > 0) {
          try {
            btn.click();
            messageSent = true;
            console.log('[Badaro Extension] ✓ Enviado');
            sendConfirmation('success', 'Enviado', phone);
            showNotification('✓ Enviado', 'success');
            setTimeout(notifyReady, 1000);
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
