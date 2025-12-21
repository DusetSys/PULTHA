// Badaro WhatsApp Auto Send Extension
// Este script automatiza o envio de mensagens no WhatsApp Web

(function() {
  'use strict';

  // ===== DETECÇÃO DA EXTENSÃO =====
  document.documentElement.setAttribute('data-badaro-extension', 'installed');
  
  // Responde a mensagens do app para confirmar que está ativa
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'BADARO_EXTENSION_PING') {
      window.postMessage({ type: 'BADARO_EXTENSION_PONG', version: '2.0.1' }, '*');
    }

    if (event.data && event.data.type === 'BADARO_CLOSE_TAB') {
      console.log('[Badaro Extension] Recebeu comando para fechar a aba');
      try {
        window.close();
      } catch (e) {
        console.log('[Badaro Extension] Não foi possível fechar a aba:', e);
      }
      return;
    }
    
    // Handle navigation command from main app
    if (event.data && event.data.type === 'BADARO_NAVIGATE_SEND') {
      console.log('[Badaro Extension] Recebeu comando de navegação:', event.data);
      navigateAndSend(event.data.phone, event.data.message);
    }
  });

  // Dispara evento customizado para notificar que a extensão carregou
  window.dispatchEvent(new CustomEvent('badaro-extension-loaded', { detail: { version: '2.0.0' } }));

  // ===== NAVIGATION AND SEND =====
  function navigateAndSend(phone, message) {
    const encodedMessage = encodeURIComponent(message);
    const waUrl = `https://web.whatsapp.com/send?phone=${phone}&text=${encodedMessage}&autosend=true`;

    // Navigate to the new URL
    window.location.href = waUrl;

    // The auto-send logic will kick in after page loads
  }

  // ===== AUTO-ENVIO =====
  const urlParams = new URLSearchParams(window.location.search);
  const hasPhone = urlParams.has('phone');
  const hasText = urlParams.has('text');
  const autoSend = urlParams.has('autosend') || (hasPhone && hasText);
  const phone = urlParams.get('phone') || '';

  // Função para enviar confirmação para a janela principal
  function sendConfirmation(status, message, phoneNum) {
    const confirmationData = {
      type: 'BADARO_SEND_CONFIRMATION',
      status: status,
      message: message,
      phone: phoneNum,
      timestamp: Date.now()
    };
    
    console.log('[Badaro Extension] Enviando confirmação:', confirmationData);
    
    // Envia para a janela opener
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(confirmationData, '*');
    }
    
    // Broadcast channel
    try {
      const channel = new BroadcastChannel('badaro_whatsapp_channel');
      channel.postMessage(confirmationData);
      channel.close();
    } catch (e) {
      console.log('[Badaro Extension] BroadcastChannel não suportado');
    }
    
    // LocalStorage fallback
    try {
      const confirmations = JSON.parse(localStorage.getItem('badaro_confirmations') || '[]');
      confirmations.push(confirmationData);
      if (confirmations.length > 100) confirmations.shift();
      localStorage.setItem('badaro_confirmations', JSON.stringify(confirmations));
    } catch (e) {
      console.log('[Badaro Extension] Erro localStorage:', e);
    }
  }

  // Notifica que está pronto para receber comandos
  function notifyReady() {
    const readyData = {
      type: 'BADARO_EXTENSION_READY',
      phone: phone,
      timestamp: Date.now()
    };
    
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(readyData, '*');
    }
    
    try {
      const channel = new BroadcastChannel('badaro_whatsapp_channel');
      channel.postMessage(readyData);
      channel.close();
    } catch (e) {}
  }

  if (!autoSend) {
    console.log('[Badaro Extension] Modo normal - aguardando comandos');
    // Notify ready after page loads
    if (document.readyState === 'complete') {
      setTimeout(notifyReady, 1000);
    } else {
      window.addEventListener('load', () => setTimeout(notifyReady, 1000));
    }
    return;
  }

  console.log('[Badaro Extension] Modo auto-envio ativado para:', phone);

  let attempts = 0;
  const maxAttempts = 60;
  let messageSent = false;

  function findAndClickSendButton() {
    if (messageSent || attempts >= maxAttempts) {
      if (!messageSent && attempts >= maxAttempts) {
        console.log('[Badaro Extension] Tempo limite atingido');
        sendConfirmation('error', 'Tempo limite atingido', phone);
        showNotification('Tempo limite atingido!', 'error');
      }
      return;
    }

    attempts++;

    const sendButtonSelectors = [
      'button[data-testid="compose-btn-send"]',
      'span[data-testid="send"]',
      'span[data-icon="send"]',
      'button[aria-label="Enviar"]',
      'button[aria-label="Send"]',
      '[data-icon="send"]',
      'button.tvf2evcx',
    ];

    for (const selector of sendButtonSelectors) {
      const sendButton = document.querySelector(selector);
      if (sendButton) {
        const messageBox = document.querySelector('[data-testid="conversation-compose-box-input"]') ||
                          document.querySelector('[contenteditable="true"][data-tab="10"]') ||
                          document.querySelector('div[contenteditable="true"]');
        
        if (messageBox && messageBox.textContent.trim().length > 0) {
          console.log('[Badaro Extension] Botão enviar encontrado, clicando...');
          
          try {
            sendButton.click();
            messageSent = true;
            console.log('[Badaro Extension] Mensagem enviada com sucesso!');
            
            sendConfirmation('success', 'Mensagem enviada com sucesso', phone);
            showNotification('✓ Mensagem enviada!', 'success');
            
            // Notify ready for next message after sending
            setTimeout(notifyReady, 1000);
            
            return;
          } catch (e) {
            console.log('[Badaro Extension] Erro ao clicar:', e);
            sendConfirmation('error', 'Erro ao clicar no botão enviar', phone);
          }
        }
      }
    }

    // Check for invalid number
    const invalidNumberPopup = document.querySelector('[data-testid="popup-controls-ok"]');
    const bodyText = document.body.innerText.toLowerCase();
    const invalidNumber = invalidNumberPopup ||
                         bodyText.includes('número de telefone compartilhado') ||
                         bodyText.includes('phone number shared via url is invalid') ||
                         bodyText.includes('invalid');
    
    if (invalidNumber) {
      console.log('[Badaro Extension] Número inválido detectado');
      sendConfirmation('invalid_number', 'Número inválido', phone);
      showNotification('✗ Número inválido!', 'error');
      
      // Notify ready for next message even on error
      setTimeout(notifyReady, 1000);
      return;
    }

    setTimeout(findAndClickSendButton, 1000);
  }

  function showNotification(message, type) {
    // Remove existing notifications
    const existing = document.querySelector('.badaro-notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = 'badaro-notification';
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 16px 24px;
      background: ${type === 'success' ? '#22c55e' : '#ef4444'};
      color: white;
      border-radius: 8px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      font-weight: bold;
      z-index: 999999;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      gap: 8px;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.remove(), 2000);
  }

  // Start auto-send
  if (document.readyState === 'complete') {
    setTimeout(findAndClickSendButton, 3000);
  } else {
    window.addEventListener('load', () => setTimeout(findAndClickSendButton, 3000));
  }

})();
