const express = require('express');
const puppeteer = require('puppeteer');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());

// Store active sessions
const sessions = new Map();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', activeSessions: sessions.size });
});

// Create a new WhatsApp session and get QR code
app.post('/session/create', async (req, res) => {
  const { sessionId } = req.body;
  const id = sessionId || uuidv4();

  try {
    console.log(`[${id}] Creating new session...`);

    // Close existing session if any
    if (sessions.has(id)) {
      const existing = sessions.get(id);
      if (existing.browser) {
        await existing.browser.close().catch(() => {});
      }
      sessions.delete(id);
    }

    const browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--single-process'
      ]
    });

    const page = await browser.newPage();
    
    // Set viewport and user agent
    await page.setViewport({ width: 1280, height: 800 });
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

    // Navigate to WhatsApp Web
    console.log(`[${id}] Navigating to WhatsApp Web...`);
    await page.goto('https://web.whatsapp.com', { 
      waitUntil: 'networkidle2',
      timeout: 60000 
    });

    // Wait for QR code to appear
    console.log(`[${id}] Waiting for QR code...`);
    
    let qrCodeData = null;
    let attempts = 0;
    const maxAttempts = 30;

    while (!qrCodeData && attempts < maxAttempts) {
      attempts++;
      
      // Check if already logged in
      const isLoggedIn = await page.evaluate(() => {
        return document.querySelector('[data-testid="chatlist"]') !== null ||
               document.querySelector('[data-testid="chat-list"]') !== null;
      });

      if (isLoggedIn) {
        console.log(`[${id}] Already logged in!`);
        sessions.set(id, { browser, page, status: 'connected' });
        return res.json({ 
          success: true, 
          sessionId: id, 
          status: 'connected',
          message: 'Already logged in'
        });
      }

      // Try to get QR code
      qrCodeData = await page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        if (canvas) {
          return canvas.toDataURL('image/png');
        }
        return null;
      });

      if (!qrCodeData) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    if (!qrCodeData) {
      await browser.close();
      return res.status(500).json({ 
        success: false, 
        error: 'Failed to get QR code after multiple attempts' 
      });
    }

    // Store session
    sessions.set(id, { browser, page, status: 'waiting_scan' });

    console.log(`[${id}] QR code captured successfully`);
    res.json({ 
      success: true, 
      sessionId: id, 
      qrCode: qrCodeData,
      status: 'waiting_scan'
    });

  } catch (error) {
    console.error(`[${id}] Error creating session:`, error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Check session status
app.post('/session/status', async (req, res) => {
  const { sessionId } = req.body;

  if (!sessionId || !sessions.has(sessionId)) {
    return res.json({ 
      success: false, 
      status: 'not_found',
      error: 'Session not found' 
    });
  }

  const session = sessions.get(sessionId);

  try {
    // Check if browser is still open
    if (!session.browser || !session.page) {
      sessions.delete(sessionId);
      return res.json({ 
        success: false, 
        status: 'closed',
        error: 'Session was closed' 
      });
    }

    // Check if logged in
    const isLoggedIn = await session.page.evaluate(() => {
      return document.querySelector('[data-testid="chatlist"]') !== null ||
             document.querySelector('[data-testid="chat-list"]') !== null ||
             document.querySelector('[aria-label="Chat list"]') !== null;
    });

    if (isLoggedIn) {
      session.status = 'connected';
      
      // Try to get phone number
      let phoneNumber = null;
      try {
        phoneNumber = await session.page.evaluate(() => {
          const profilePic = document.querySelector('[data-testid="menu-bar-user-avatar"]');
          if (profilePic) {
            const parent = profilePic.closest('[title]');
            return parent?.getAttribute('title') || null;
          }
          return null;
        });
      } catch (e) {
        console.log('Could not get phone number');
      }

      return res.json({ 
        success: true, 
        status: 'connected',
        phoneNumber
      });
    }

    // Check if QR code is still visible
    const hasQrCode = await session.page.evaluate(() => {
      return document.querySelector('canvas') !== null;
    });

    if (hasQrCode) {
      // Get fresh QR code
      const qrCode = await session.page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        return canvas ? canvas.toDataURL('image/png') : null;
      });

      return res.json({ 
        success: true, 
        status: 'waiting_scan',
        qrCode
      });
    }

    return res.json({ 
      success: true, 
      status: session.status || 'unknown'
    });

  } catch (error) {
    console.error(`[${sessionId}] Error checking status:`, error);
    return res.json({ 
      success: false, 
      status: 'error',
      error: error.message 
    });
  }
});

// Take screenshot
app.post('/session/screenshot', async (req, res) => {
  const { sessionId } = req.body;

  if (!sessionId || !sessions.has(sessionId)) {
    return res.status(404).json({ 
      success: false, 
      error: 'Session not found' 
    });
  }

  const session = sessions.get(sessionId);

  try {
    const screenshot = await session.page.screenshot({ 
      encoding: 'base64',
      type: 'png'
    });

    res.json({ 
      success: true, 
      screenshot: `data:image/png;base64,${screenshot}`
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Close session
app.post('/session/close', async (req, res) => {
  const { sessionId } = req.body;

  if (!sessionId || !sessions.has(sessionId)) {
    return res.json({ 
      success: true, 
      message: 'Session not found or already closed' 
    });
  }

  const session = sessions.get(sessionId);

  try {
    if (session.browser) {
      await session.browser.close();
    }
    sessions.delete(sessionId);
    
    console.log(`[${sessionId}] Session closed`);
    res.json({ success: true });
  } catch (error) {
    sessions.delete(sessionId);
    res.json({ success: true, warning: error.message });
  }
});

// Close all sessions
app.post('/session/close-all', async (req, res) => {
  const closedIds = [];
  
  for (const [id, session] of sessions) {
    try {
      if (session.browser) {
        await session.browser.close();
      }
      closedIds.push(id);
    } catch (e) {
      console.error(`Error closing session ${id}:`, e);
    }
  }
  
  sessions.clear();
  res.json({ success: true, closed: closedIds });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`WhatsApp Puppeteer Server running on port ${PORT}`);
});
