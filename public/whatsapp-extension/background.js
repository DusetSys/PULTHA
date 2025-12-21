// Badaro WhatsApp Auto Send Extension - Background service worker (MV3)
// Responsável por baixar mídia sem limitações de CORS (com host_permissions)

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== 'BADARO_DOWNLOAD_MEDIA' || !message.url) return;

  (async () => {
    try {
      const response = await fetch(message.url, { credentials: 'omit' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const contentType = response.headers.get('content-type') || '';

      const finalUrl = response.url || message.url;
      const urlPath = finalUrl.split('?')[0];
      const fileName = urlPath.split('/').pop() || 'media';

      sendResponse({
        ok: true,
        arrayBuffer,
        contentType,
        fileName,
      });
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
    }
  })();

  return true; // keep channel open for async response
});
