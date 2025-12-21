// Badaro WhatsApp Auto Send Extension v5.0
// Suporte a envio de mídia (imagem/vídeo)

(function() {
  'use strict';

  const VERSION = '5.0.0';
  let broadcastChannel = null;
  let lastRequester = null;

  // Pending media to send
  let pendingMedia = null;

  // Pending text command to send
  let pendingText = null;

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
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data?.type) return;

    // Guarda quem enviou (funciona mesmo quando window.opener é null em PWA/noopener)
    if (event.source) {
      lastRequester = event.source;
    }

    // Aceita comandos apenas do opener (quando existir)
    if (window.opener && event.source !== window.opener) return;

    console.log('[Badaro Extension] postMessage recebido:', data.type);

    if (data.type === 'BADARO_PING') {
      const urlParams = new URLSearchParams(window.location.search);
      const urlPhone = urlParams.get('phone') || '';
      sendBroadcast({ type: 'BADARO_PONG', version: VERSION, phone: data.phone || urlPhone });
      return;
    }

    if (data.type === 'BADARO_NAVIGATE_SEND') {
      navigateToNumber(data.phone, data.message);
    }

    if (data.type === 'BADARO_SEND_TEXT') {
      console.log('[Badaro Extension] Recebido texto para envio');
      pendingText = {
        phone: data.phone,
        message: data.message,
      };
      startTextCommandSend();
    }

    if (data.type === 'BADARO_SEND_MEDIA') {
      console.log('[Badaro Extension] Recebido mídia para envio:', data.mediaType);
      pendingMedia = {
        phone: data.phone,
        message: data.message,
        mediaBase64: data.mediaBase64,
        mediaType: data.mediaType,
        mimeType: data.mimeType
      };
      // Start media send process
      startMediaSend();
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
    window.location.href = `https://web.whatsapp.com/send?phone=${phone}&text=${encodedMessage}`;
  }

  function sendBroadcast(data) {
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

    if (window.opener && !window.opener.closed) {
      try {
        window.opener.postMessage(data, '*');
      } catch (e) {}
    }

    if (lastRequester && lastRequester !== window.opener) {
      try {
        // Responde diretamente ao emissor do comando (mais confiável que opener)
        lastRequester.postMessage(data, '*');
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
      phone: typeof phone === 'string' && phone ? phone : undefined,
      timestamp: Date.now()
    });
  }

  // ===== MEDIA SEND LOGIC =====
  function startMediaSend() {
    if (!pendingMedia) return;

    const { phone, message, mediaBase64, mediaType, mimeType } = pendingMedia;
    console.log('[Badaro Extension] Iniciando envio de mídia para:', phone);

    let mediaAttempts = 0;
    const maxMediaAttempts = 30;
    let mediaSent = false;

    function attemptMediaSend() {
      if (mediaSent) return;

      if (mediaAttempts >= maxMediaAttempts) {
        console.log('[Badaro Extension] Timeout mídia');
        sendConfirmation('timeout', phone);
        showNotification('⏱ Timeout mídia', 'error');
        pendingMedia = null;
        return;
      }

      mediaAttempts++;

      // Check for invalid number
      const invalidPopup = document.querySelector('[data-testid="popup-controls-ok"]');
      const pageText = document.body?.innerText?.toLowerCase() || '';
      const isInvalid = invalidPopup || 
                        pageText.includes('número de telefone compartilhado') ||
                        pageText.includes('phone number shared via url is invalid');

      if (isInvalid) {
        console.log('[Badaro Extension] Número inválido');
        sendConfirmation('invalid_number', phone);
        showNotification('✗ Inválido', 'error');
        mediaSent = true;
        pendingMedia = null;
        return;
      }

      // Look for the attach button
      const attachButton = document.querySelector('[data-testid="attach-menu-plus"]') ||
                          document.querySelector('span[data-icon="plus"]') ||
                          document.querySelector('span[data-icon="clip"]') ||
                          document.querySelector('[data-testid="clip"]');

      if (!attachButton) {
        console.log('[Badaro Extension] Aguardando botão de anexo... tentativa:', mediaAttempts);
        setTimeout(attemptMediaSend, 1000);
        return;
      }

      // Click attach button to open menu
      console.log('[Badaro Extension] Clicando no botão de anexo');
      attachButton.click();

      setTimeout(() => {
        // Look for image/video input
        const mediaInput = document.querySelector('input[accept="image/*,video/mp4,video/3gpp,video/quicktime"]') ||
                          document.querySelector('input[accept*="image"]') ||
                          document.querySelector('[data-testid="attach-image"] input') ||
                          document.querySelector('li[data-testid="mi-attach-media"] input[type="file"]');

        if (mediaInput) {
          console.log('[Badaro Extension] Input de mídia encontrado, inserindo arquivo...');
          
          // Convert base64 to file and attach
          try {
            const byteString = atob(mediaBase64.split(',')[1]);
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: mimeType });
            const file = new File([blob], `media.${mediaType === 'image' ? 'jpg' : 'mp4'}`, { type: mimeType });

            // Create a DataTransfer to set files
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(file);
            mediaInput.files = dataTransfer.files;

            // Trigger change event
            const changeEvent = new Event('change', { bubbles: true });
            mediaInput.dispatchEvent(changeEvent);

            console.log('[Badaro Extension] Arquivo anexado, aguardando preview...');

            // Wait for preview and add caption
            setTimeout(() => {
              addCaptionAndSend(phone, message);
            }, 2000);

          } catch (e) {
            console.error('[Badaro Extension] Erro ao anexar arquivo:', e);
            sendConfirmation('error', phone);
            showNotification('✗ Erro anexo', 'error');
            pendingMedia = null;
          }
        } else {
          console.log('[Badaro Extension] Input de mídia não encontrado, tentando novamente...');
          // Close menu and retry
          document.body.click();
          setTimeout(attemptMediaSend, 1000);
        }
      }, 500);
    }

    // Start after a delay to let the page load
    setTimeout(attemptMediaSend, 2000);
  }

  function addCaptionAndSend(phone, message) {
    let captionAttempts = 0;
    const maxCaptionAttempts = 15;
    let captionSent = false;

    function attemptCaptionSend() {
      if (captionSent) return;

      if (captionAttempts >= maxCaptionAttempts) {
        console.log('[Badaro Extension] Timeout caption');
        sendConfirmation('timeout', phone);
        showNotification('⏱ Timeout legenda', 'error');
        pendingMedia = null;
        return;
      }

      captionAttempts++;

      // Look for caption input in preview modal
      const captionInput = document.querySelector('[data-testid="media-caption-input-container"] div[contenteditable="true"]') ||
                          document.querySelector('div[data-testid="media-caption-input"]') ||
                          document.querySelector('.copyable-text.selectable-text[data-tab="10"]') ||
                          document.querySelector('div[contenteditable="true"][data-lexical-editor="true"]');

      // Look for send button in preview modal
      const sendButton = document.querySelector('[data-testid="send"]') ||
                        document.querySelector('span[data-icon="send"]') ||
                        document.querySelector('[aria-label="Enviar"]') ||
                        document.querySelector('[aria-label="Send"]');

      if (captionInput && sendButton) {
        console.log('[Badaro Extension] Adicionando legenda...');
        
        // Add caption
        if (message && message.trim()) {
          captionInput.focus();
          // Clear existing content
          captionInput.innerHTML = '';
          
          // Insert text
          document.execCommand('insertText', false, message);
          
          // Also try direct text content
          if (!captionInput.textContent) {
            captionInput.textContent = message;
            captionInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }

        // Wait a bit then click send
        setTimeout(() => {
          console.log('[Badaro Extension] Enviando mídia com legenda...');
          sendButton.click();
          captionSent = true;
          pendingMedia = null;
          
          sendConfirmation('success', phone);
          showNotification('✓ Mídia enviada', 'success');
        }, 500);

      } else {
        console.log('[Badaro Extension] Aguardando preview da mídia... tentativa:', captionAttempts);
        setTimeout(attemptCaptionSend, 1000);
      }
    }

    attemptCaptionSend();
  }

  // ===== TEXT COMMAND SEND (from app) =====
  function startTextCommandSend() {
    if (!pendingText) return;

    const { phone, message } = pendingText;
    console.log('[Badaro Extension] Iniciando envio de texto (comando) para:', phone);

    let attempts = 0;
    const maxAttempts = 30;

    function attempt() {
      if (!pendingText) return;

      if (attempts >= maxAttempts) {
        console.log('[Badaro Extension] Timeout texto (comando)');
        sendConfirmation('timeout', phone);
        showNotification('⏱ Timeout texto', 'error');
        pendingText = null;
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
        pendingText = null;
        return;
      }

      const msgBox = document.querySelector('[data-testid="conversation-compose-box-input"]') ||
        document.querySelector('div[contenteditable="true"][data-tab="10"]') ||
        document.querySelector('div[contenteditable="true"]');

      const sendBtn = document.querySelector('button[data-testid="compose-btn-send"]') ||
        document.querySelector('span[data-testid="send"]') ||
        document.querySelector('span[data-icon="send"]') ||
        document.querySelector('[data-icon="send"]') ||
        document.querySelector('button[aria-label="Enviar"]') ||
        document.querySelector('button[aria-label="Send"]') ||
        document.querySelector('[aria-label="Enviar"]') ||
        document.querySelector('[aria-label="Send"]');

      if (!msgBox || !sendBtn) {
        setTimeout(attempt, 1000);
        return;
      }

      try {
        // inserir texto
        msgBox.focus();
        msgBox.innerHTML = '';
        if (message && message.trim()) {
          document.execCommand('insertText', false, message);
          if (!msgBox.textContent || !msgBox.textContent.trim()) {
            msgBox.textContent = message;
            msgBox.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }

        setTimeout(() => {
          try {
            sendBtn.click();
            console.log('[Badaro Extension] ✓ Texto enviado (comando):', phone);
            sendConfirmation('success', phone);
            showNotification('✓ Enviado', 'success');
            pendingText = null;
          } catch (e) {
            setTimeout(attempt, 1000);
          }
        }, 400);
      } catch (e) {
        setTimeout(attempt, 1000);
      }
    }

    setTimeout(attempt, 1200);
  }

  // ===== AUTO-ENVIO (texto simples) =====
  const urlParams = new URLSearchParams(window.location.search);
  const phone = urlParams.get('phone') || '';
  const text = urlParams.get('text') || '';

  // If no text in URL, might be media mode - wait for message
  if (!phone) {
    console.log('[Badaro Extension v' + VERSION + '] Standby - aguardando comandos');
    setTimeout(notifyReady, 1000);
    return;
  }

  // If phone but no text, wait for potential media command
  if (!text) {
    console.log('[Badaro Extension v' + VERSION + '] Aguardando mídia para:', phone);
    setTimeout(notifyReady, 1000);
    return;
  }

  console.log('[Badaro Extension v' + VERSION + '] Auto-envio texto para:', phone);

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