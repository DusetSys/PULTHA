// Badaro WhatsApp Auto Send Extension
// Este script automatiza o envio de mensagens no WhatsApp Web

(function() {
  'use strict';

  // ===== DETECÇÃO DA EXTENSÃO =====
  document.documentElement.setAttribute('data-badaro-extension', 'installed');
  
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'BADARO_EXTENSION_PING') {
      window.postMessage({ type: 'BADARO_EXTENSION_PONG', version: '1.0.0' }, '*');
    }
  });

  window.dispatchEvent(new CustomEvent('badaro-extension-loaded', { detail: { version: '1.0.0' } }));

  // ===== AUTO-ENVIO =====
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

  function sendConfirmation(status, message, phone) {
    const confirmationData = {
      type: 'BADARO_SEND_CONFIRMATION',
      status: status,
      message: message,
      phone: phone,
      timestamp: Date.now()
    };
    
    console.log('[Badaro Extension] Enviando confirmação:', confirmationData);
    
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(confirmationData, '*');
    }
    
    try {
      const channel = new BroadcastChannel('badaro_whatsapp_channel');
      channel.postMessage(confirmationData);
      channel.close();
    } catch (e) {
      console.log('[Badaro Extension] BroadcastChannel não suportado');
    }
    
    try {
      const confirmations = JSON.parse(localStorage.getItem('badaro_confirmations') || '[]');
      confirmations.push(confirmationData);
      if (confirmations.length > 100) {
        confirmations.shift();
      }
      localStorage.setItem('badaro_confirmations', JSON.stringify(confirmations));
    } catch (e) {
      console.log('[Badaro Extension] Erro ao salvar confirmação:', e);
    }
  }

  let attempts = 0;
  const maxAttempts = 120;
  let messageSent = false;
  let mediaAttached = false;

  // Função para baixar mídia e converter para File
  // 1) tenta via fetch da página (pode falhar por CORS)
  // 2) fallback via service worker da extensão (sem CORS, requer host_permissions)
  function downloadViaBackground(url) {
    return new Promise((resolve) => {
      try {
        if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
          resolve(null);
          return;
        }

        chrome.runtime.sendMessage({ type: 'BADARO_DOWNLOAD_MEDIA', url }, (resp) => {
          if (chrome.runtime?.lastError) {
            console.log('[Badaro Extension] Background download error:', chrome.runtime.lastError.message);
            resolve(null);
            return;
          }
          resolve(resp);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function downloadMedia(url, type) {
    try {
      console.log('[Badaro Extension] Baixando mídia:', url);

      let blob = null;
      let mimeType = '';
      let fileName = '';

      // Tentativa 1: fetch direto
      try {
        const response = await fetch(url, {
          mode: 'cors',
          credentials: 'omit'
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        blob = await response.blob();
        mimeType = blob.type || response.headers.get('content-type') || type || '';

        const urlPath = (response.url || url).split('?')[0];
        fileName = urlPath.split('/').pop() || 'media';

        console.log('[Badaro Extension] Download via fetch OK');
      } catch (e) {
        console.log('[Badaro Extension] Fetch direto falhou (provável CORS). Tentando via background...');

        const bg = await downloadViaBackground(url);
        if (!bg?.ok || !bg.arrayBuffer) {
          console.log('[Badaro Extension] Background download falhou:', bg?.error);
          return null;
        }

        mimeType = bg.contentType || type || '';
        fileName = bg.fileName || 'media';
        blob = new Blob([bg.arrayBuffer], { type: mimeType || 'application/octet-stream' });

        console.log('[Badaro Extension] Download via background OK');
      }

      // Determina o tipo correto (fallback)
      if (!mimeType || mimeType === 'application/octet-stream') {
        if (url.match(/\.(jpg|jpeg)$/i)) mimeType = 'image/jpeg';
        else if (url.match(/\.png$/i)) mimeType = 'image/png';
        else if (url.match(/\.gif$/i)) mimeType = 'image/gif';
        else if (url.match(/\.webp$/i)) mimeType = 'image/webp';
        else if (url.match(/\.mp4$/i)) mimeType = 'video/mp4';
        else if (url.match(/\.webm$/i)) mimeType = 'video/webm';
        else if (url.match(/\.pdf$/i)) mimeType = 'application/pdf';
        else mimeType = type || 'image/jpeg';
      }

      // Normaliza nome do arquivo
      if (!fileName.includes('.')) {
        const ext = mimeType.split('/')[1] || 'bin';
        fileName = `media.${ext}`;
      }

      const file = new File([blob], fileName, { type: mimeType });
      console.log('[Badaro Extension] Mídia pronta:', file.name, file.type, file.size, 'bytes');
      return file;
    } catch (error) {
      console.error('[Badaro Extension] Erro ao baixar mídia:', error);
      return null;
    }
  }

  // Função para esperar um elemento aparecer
  function waitForElement(selectors, timeout = 10000) {
    return new Promise((resolve) => {
      const startTime = Date.now();
      
      const check = () => {
        for (const selector of selectors) {
          const element = document.querySelector(selector);
          if (element) {
            resolve(element);
            return;
          }
        }
        
        if (Date.now() - startTime < timeout) {
          setTimeout(check, 200);
        } else {
          resolve(null);
        }
      };
      
      check();
    });
  }

  // Função para anexar mídia no WhatsApp
  async function attachMedia(file) {
    try {
      console.log('[Badaro Extension] Iniciando anexação de mídia...');
      
      // Espera o chat carregar
      const chatPanel = await waitForElement([
        '[data-testid="conversation-panel-wrapper"]',
        '#main',
        '[data-testid="conversation-compose-box-input"]'
      ], 15000);
      
      if (!chatPanel) {
        console.log('[Badaro Extension] Painel do chat não encontrado');
        return false;
      }
      
      console.log('[Badaro Extension] Chat carregado, procurando botão de anexo...');
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Seletores do botão de anexo
      const attachButtonSelectors = [
        'span[data-icon="plus"]',
        '[data-testid="clip"]',
        'span[data-icon="attach-menu-plus"]',
        'span[data-icon="clip"]',
        '[aria-label="Anexar"]',
        '[aria-label="Attach"]',
        'button[title="Anexar"]',
        'button[title="Attach"]'
      ];
      
      const attachButton = await waitForElement(attachButtonSelectors, 10000);
      
      if (!attachButton) {
        console.log('[Badaro Extension] Botão de anexo não encontrado');
        return false;
      }
      
      console.log('[Badaro Extension] Botão de anexo encontrado, clicando...');
      
      // Clica no botão de anexo
      const clickTarget = attachButton.closest('button') || attachButton.closest('div[role="button"]') || attachButton;
      clickTarget.click();
      
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Procura o input de arquivo
      console.log('[Badaro Extension] Procurando input de arquivo...');
      
      // Primeiro tenta encontrar o input diretamente
      let fileInput = document.querySelector('input[type="file"][accept*="image"]') ||
                      document.querySelector('input[type="file"][accept*="video"]') ||
                      document.querySelector('input[type="file"]');
      
      if (!fileInput) {
        // Clica no botão de fotos/vídeos
        const mediaButtonSelectors = [
          '[data-testid="mi-attach-media"]',
          'li[data-testid="mi-attach-media"]',
          'span[data-icon="attach-image"]',
          '[aria-label="Fotos e vídeos"]',
          '[aria-label="Photos & videos"]',
          '[data-icon="attach-image"]'
        ];
        
        for (const selector of mediaButtonSelectors) {
          const mediaButton = document.querySelector(selector);
          if (mediaButton) {
            console.log('[Badaro Extension] Clicando no botão de mídia...');
            const btn = mediaButton.closest('li') || mediaButton.closest('button') || mediaButton;
            btn.click();
            await new Promise(resolve => setTimeout(resolve, 500));
            break;
          }
        }
        
        // Procura o input novamente
        fileInput = document.querySelector('input[type="file"][accept*="image"]') ||
                    document.querySelector('input[type="file"][accept*="video"]') ||
                    document.querySelector('input[type="file"]');
      }
      
      if (!fileInput) {
        console.log('[Badaro Extension] Input de arquivo não encontrado, tentando fallback...');
        
        // Lista todos os inputs de arquivo
        const allInputs = document.querySelectorAll('input[type="file"]');
        console.log('[Badaro Extension] Inputs encontrados:', allInputs.length);
        
        if (allInputs.length > 0) {
          fileInput = allInputs[0];
        }
      }
      
      if (!fileInput) {
        console.log('[Badaro Extension] Nenhum input de arquivo encontrado');
        document.body.click();
        return false;
      }
      
      console.log('[Badaro Extension] Input encontrado:', fileInput.accept);
      
      // Cria um DataTransfer para simular o upload
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      
      // Define os arquivos no input
      Object.defineProperty(fileInput, 'files', {
        value: dataTransfer.files,
        writable: true
      });
      
      // Dispara eventos
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      fileInput.dispatchEvent(new Event('input', { bubbles: true }));
      
      console.log('[Badaro Extension] Eventos disparados, aguardando preview...');
      
      // Espera o preview carregar
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Verifica se o preview apareceu
      const previewSelectors = [
        '[data-testid="media-canvas-container"]',
        '[data-testid="media-preview"]',
        '.media-preview',
        'img[src*="blob:"]',
        'video[src*="blob:"]'
      ];
      
      let previewFound = false;
      for (const selector of previewSelectors) {
        if (document.querySelector(selector)) {
          previewFound = true;
          console.log('[Badaro Extension] Preview encontrado:', selector);
          break;
        }
      }
      
      if (previewFound) {
        console.log('[Badaro Extension] Preview encontrado: mídia anexada');
        return true;
      }

      console.log('[Badaro Extension] Preview não encontrado, mas tentando enviar mesmo assim...');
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
    console.log('[Badaro Extension] Tentativa', attempts, '- Procurando botão enviar...');

    // Seletores do botão enviar
    const sendButtonSelectors = [
      'span[data-icon="send"]',
      'button[data-testid="compose-btn-send"]',
      'span[data-testid="send"]',
      '[data-icon="send"]',
      '[aria-label="Enviar"]',
      '[aria-label="Send"]'
    ];

    for (const selector of sendButtonSelectors) {
      const sendButton = document.querySelector(selector);
      if (sendButton) {
        // Verifica se tem conteúdo para enviar
        const messageBox = document.querySelector('[data-testid="conversation-compose-box-input"]') ||
                          document.querySelector('[contenteditable="true"][data-tab="10"]') ||
                          document.querySelector('div[contenteditable="true"]');
        
        const urlText = (urlParams.get('text') || '').trim();
        const hasTextFromUrl = urlText.length > 0;
        const hasTextContent = !!(messageBox && messageBox.textContent && messageBox.textContent.trim().length > 0);
        const hasContent = hasTextContent || hasTextFromUrl || mediaAttached;
        
        if (hasContent) {
          console.log('[Badaro Extension] Botão enviar encontrado, clicando...');
          
          try {
            const clickTarget = sendButton.closest('button') || sendButton;
            clickTarget.click();
            messageSent = true;
            console.log('[Badaro Extension] Mensagem enviada com sucesso!');
            
            sendConfirmation('success', 'Mensagem enviada com sucesso', phone);
            showNotification('✓ Mensagem enviada!', 'success');
            
            return;
          } catch (e) {
            console.log('[Badaro Extension] Erro ao clicar:', e);
            sendConfirmation('error', 'Erro ao clicar no botão enviar', phone);
          }
        } else {
          console.log('[Badaro Extension] Botão encontrado mas sem conteúdo ainda');
        }
      }
    }

    // Verifica erro de número inválido
    const invalidNumberPopup = document.querySelector('[data-testid="popup-controls-ok"]');
    const bodyText = document.body.innerText.toLowerCase();
    const invalidNumber = invalidNumberPopup ||
                         bodyText.includes('número de telefone compartilhado') ||
                         bodyText.includes('phone number shared via url is invalid') ||
                         bodyText.includes('invalid');
    
    if (invalidNumber && attempts > 10) {
      console.log('[Badaro Extension] Número inválido detectado');
      sendConfirmation('invalid_number', 'Número inválido', phone);
      showNotification('✗ Número inválido!', 'error');
      return;
    }

    setTimeout(findAndClickSendButton, 1000);
  }

  function showNotification(message, type) {
    const existing = document.getElementById('badaro-notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.id = 'badaro-notification';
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
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  // Função principal
  async function initAutoSend() {
    console.log('[Badaro Extension] Iniciando auto-envio...');
    console.log('[Badaro Extension] Tem mídia:', !!mediaUrl);
    
    // Aguarda a página carregar
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Se tem mídia, anexa primeiro
    if (mediaUrl) {
      console.log('[Badaro Extension] Processando mídia...');

      const file = await downloadMedia(mediaUrl, mediaType);
      if (!file) {
        console.log('[Badaro Extension] Falha ao baixar mídia');
        sendConfirmation('error', 'Falha ao baixar mídia', phone);
        showNotification('Falha ao baixar mídia!', 'error');
        return;
      }

      const attached = await attachMedia(file);
      if (!attached) {
        console.log('[Badaro Extension] Falha ao anexar mídia');
        sendConfirmation('error', 'Falha ao anexar mídia', phone);
        showNotification('Falha ao anexar mídia!', 'error');
        return;
      }

      mediaAttached = true;
      console.log('[Badaro Extension] Mídia pronta, aguardando botão enviar...');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Inicia a busca pelo botão enviar
    findAndClickSendButton();
  }

  // Aguarda a página carregar
  if (document.readyState === 'complete') {
    initAutoSend();
  } else {
    window.addEventListener('load', initAutoSend);
  }

})();
