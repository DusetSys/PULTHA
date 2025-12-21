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
  const mediaUrl = urlParams.get('mediaUrl') || '';
  const mediaType = urlParams.get('mediaType') || '';

  if (!autoSend) {
    console.log('[Badaro Extension] Modo normal - sem auto-envio');
    return;
  }

  console.log('[Badaro Extension] Modo auto-envio ativado para:', phone);
  if (mediaUrl) {
    console.log('[Badaro Extension] Mídia detectada:', mediaType, mediaUrl);
  }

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
  const maxAttempts = 90; // 90 segundos máximo para mídia
  let messageSent = false;
  let mediaAttached = false;

  // Função para baixar mídia e converter para File
  async function downloadMedia(url, type) {
    try {
      console.log('[Badaro Extension] Baixando mídia:', url);
      const response = await fetch(url);
      if (!response.ok) throw new Error('Falha ao baixar mídia');
      
      const blob = await response.blob();
      const fileName = url.split('/').pop() || `media.${type.split('/')[1] || 'file'}`;
      const file = new File([blob], fileName, { type: blob.type || type });
      
      console.log('[Badaro Extension] Mídia baixada:', file.name, file.type, file.size);
      return file;
    } catch (error) {
      console.error('[Badaro Extension] Erro ao baixar mídia:', error);
      return null;
    }
  }

  // Função para anexar mídia no WhatsApp
  async function attachMedia(file) {
    try {
      console.log('[Badaro Extension] Anexando mídia...');
      
      // Encontra o botão de anexo
      const attachButtonSelectors = [
        'span[data-icon="plus"]',
        'span[data-icon="attach-menu-plus"]',
        '[data-testid="attach-menu-plus"]',
        'button[title="Anexar"]',
        'button[title="Attach"]',
        'span[data-icon="clip"]',
        '[data-icon="clip"]'
      ];
      
      let attachButton = null;
      for (const selector of attachButtonSelectors) {
        attachButton = document.querySelector(selector);
        if (attachButton) break;
      }
      
      if (!attachButton) {
        console.log('[Badaro Extension] Botão de anexo não encontrado');
        return false;
      }
      
      // Clica no botão de anexo
      attachButton.click();
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Encontra o input de arquivo para imagens/vídeos
      const inputSelectors = [
        'input[accept="image/*,video/mp4,video/3gpp,video/quicktime"]',
        'input[accept*="image"]',
        'input[type="file"]'
      ];
      
      let fileInput = null;
      for (const selector of inputSelectors) {
        const inputs = document.querySelectorAll(selector);
        for (const input of inputs) {
          if (input && !input.disabled) {
            fileInput = input;
            break;
          }
        }
        if (fileInput) break;
      }
      
      if (!fileInput) {
        // Tenta clicar no botão de fotos/vídeos primeiro
        const photoButtonSelectors = [
          '[data-testid="mi-attach-media"]',
          'span[data-icon="attach-image"]',
          'li[data-testid="mi-attach-media"]',
          'button[aria-label="Fotos e vídeos"]',
          'button[aria-label="Photos & videos"]'
        ];
        
        for (const selector of photoButtonSelectors) {
          const photoButton = document.querySelector(selector);
          if (photoButton) {
            photoButton.click();
            await new Promise(resolve => setTimeout(resolve, 500));
            break;
          }
        }
        
        // Tenta encontrar o input novamente
        for (const selector of inputSelectors) {
          fileInput = document.querySelector(selector);
          if (fileInput) break;
        }
      }
      
      if (!fileInput) {
        console.log('[Badaro Extension] Input de arquivo não encontrado');
        // Fecha o menu de anexo
        document.body.click();
        return false;
      }
      
      // Cria um DataTransfer para simular o upload
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      fileInput.files = dataTransfer.files;
      
      // Dispara evento de change
      const changeEvent = new Event('change', { bubbles: true });
      fileInput.dispatchEvent(changeEvent);
      
      console.log('[Badaro Extension] Mídia anexada com sucesso');
      return true;
    } catch (error) {
      console.error('[Badaro Extension] Erro ao anexar mídia:', error);
      return false;
    }
  }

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
        // Verifica se o campo de mensagem tem texto OU se tem mídia
        const messageBox = document.querySelector('[data-testid="conversation-compose-box-input"]') ||
                          document.querySelector('[contenteditable="true"][data-tab="10"]') ||
                          document.querySelector('div[contenteditable="true"]');
        
        const hasContent = (messageBox && messageBox.textContent.trim().length > 0) || mediaAttached;
        
        if (hasContent) {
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

  // Função principal de inicialização
  async function initAutoSend() {
    console.log('[Badaro Extension] Iniciando auto-envio...');
    
    // Se tem mídia, precisa anexar primeiro
    if (mediaUrl) {
      // Aguarda a página carregar
      await new Promise(resolve => setTimeout(resolve, 4000));
      
      // Baixa a mídia
      const file = await downloadMedia(mediaUrl, mediaType);
      if (file) {
        // Aguarda o chat carregar
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Anexa a mídia
        const attached = await attachMedia(file);
        if (attached) {
          mediaAttached = true;
          // Aguarda o preview da mídia carregar
          await new Promise(resolve => setTimeout(resolve, 2000));
        } else {
          console.log('[Badaro Extension] Falha ao anexar mídia, enviando apenas texto');
        }
      }
    }
    
    // Inicia a busca pelo botão de enviar
    setTimeout(findAndClickSendButton, mediaUrl ? 1000 : 3000);
  }

  // Aguarda a página carregar completamente
  if (document.readyState === 'complete') {
    initAutoSend();
  } else {
    window.addEventListener('load', initAutoSend);
  }

})();
