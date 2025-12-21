// Badaro WhatsApp Auto Send Extension
// Este script automatiza o envio de mensagens no WhatsApp Web

(function() {
  'use strict';

  // ===== DETECÇÃO DA EXTENSÃO =====
  // Marca que a extensão está instalada (usado pelo app para detectar)
  document.documentElement.setAttribute('data-badaro-extension', 'installed');
  
  // Responde a mensagens do app para confirmar que está ativa
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'BADARO_EXTENSION_PING') {
      window.postMessage({ type: 'BADARO_EXTENSION_PONG', version: '1.0.0' }, '*');
    }
  });

  // Dispara evento customizado para notificar que a extensão carregou
  window.dispatchEvent(new CustomEvent('badaro-extension-loaded', { detail: { version: '1.0.0' } }));

  // ===== AUTO-ENVIO =====
  // Verifica se é uma URL de envio automático
  const urlParams = new URLSearchParams(window.location.search);
  const hasPhone = urlParams.has('phone');
  const hasText = urlParams.has('text');
  const autoSend = urlParams.has('autosend') || (hasPhone && hasText);
  const phone = urlParams.get('phone') || '';

  if (!autoSend) {
    console.log('[Badaro Extension] Modo normal - sem auto-envio');
    return;
  }

  console.log('[Badaro Extension] Modo auto-envio ativado para:', phone);

  // Função para enviar confirmação para a janela principal
  function sendConfirmation(status, message, phone) {
    const confirmationData = {
      type: 'BADARO_SEND_CONFIRMATION',
      status: status, // 'success', 'error', 'invalid_number'
      message: message,
      phone: phone,
      timestamp: Date.now()
    };
    
    console.log('[Badaro Extension] Enviando confirmação:', confirmationData);
    
    // Envia para a janela opener (se existir)
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(confirmationData, '*');
    }
    
    // Também tenta via broadcast channel para maior compatibilidade
    try {
      const channel = new BroadcastChannel('badaro_whatsapp_channel');
      channel.postMessage(confirmationData);
      channel.close();
    } catch (e) {
      console.log('[Badaro Extension] BroadcastChannel não suportado');
    }
    
    // Também salva no localStorage para fallback
    try {
      const confirmations = JSON.parse(localStorage.getItem('badaro_confirmations') || '[]');
      confirmations.push(confirmationData);
      // Mantém apenas as últimas 100 confirmações
      if (confirmations.length > 100) {
        confirmations.shift();
      }
      localStorage.setItem('badaro_confirmations', JSON.stringify(confirmations));
    } catch (e) {
      console.log('[Badaro Extension] Erro ao salvar confirmação:', e);
    }
  }

  let attempts = 0;
  const maxAttempts = 60; // 60 segundos máximo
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

    // Seletores do botão enviar do WhatsApp Web (podem mudar com atualizações)
    const sendButtonSelectors = [
      'button[data-testid="compose-btn-send"]',
      'span[data-testid="send"]',
      'span[data-icon="send"]',
      'button[aria-label="Enviar"]',
      'button[aria-label="Send"]',
      '[data-icon="send"]',
      'button.tvf2evcx', // Classe comum do botão
    ];

    for (const selector of sendButtonSelectors) {
      const sendButton = document.querySelector(selector);
      if (sendButton) {
        // Verifica se o campo de mensagem tem texto
        const messageBox = document.querySelector('[data-testid="conversation-compose-box-input"]') ||
                          document.querySelector('[contenteditable="true"][data-tab="10"]') ||
                          document.querySelector('div[contenteditable="true"]');
        
        if (messageBox && messageBox.textContent.trim().length > 0) {
          console.log('[Badaro Extension] Botão enviar encontrado, clicando...');
          
          // Tenta clicar no botão
          try {
            sendButton.click();
            messageSent = true;
            console.log('[Badaro Extension] Mensagem enviada com sucesso!');
            
            // Envia confirmação de sucesso
            sendConfirmation('success', 'Mensagem enviada com sucesso', phone);
            
            // Mostra notificação visual
            showNotification('✓ Mensagem enviada!', 'success');
            
            return;
          } catch (e) {
            console.log('[Badaro Extension] Erro ao clicar:', e);
            sendConfirmation('error', 'Erro ao clicar no botão enviar', phone);
          }
        }
      }
    }

    // Verifica se há erro de número inválido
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
      return;
    }

    // Continua tentando
    setTimeout(findAndClickSendButton, 1000);
  }

  function showNotification(message, type) {
    const notification = document.createElement('div');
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
      animation: slideIn 0.3s ease-out;
      display: flex;
      align-items: center;
      gap: 8px;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  // Aguarda a página carregar completamente
  if (document.readyState === 'complete') {
    setTimeout(findAndClickSendButton, 3000); // Aguarda 3s para o WhatsApp carregar
  } else {
    window.addEventListener('load', () => {
      setTimeout(findAndClickSendButton, 3000);
    });
  }

})();
