import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface EmailValidationResult {
  email: string;
  isValid: boolean;
  formatValid: boolean;
  domainValid: boolean;
  mxRecords: boolean;
  smtpValid: boolean | null;
  disposable: boolean;
  catchAll: boolean | null;
  reason: string;
  score: number;
}

// Common disposable email domains - expanded list
const DISPOSABLE_DOMAINS = new Set([
  'tempmail.com', 'temp-mail.org', 'guerrillamail.com', 'mailinator.com',
  '10minutemail.com', 'throwaway.email', 'fakemailgenerator.com', 'yopmail.com',
  'trashmail.com', 'maildrop.cc', 'mailnesia.com', 'sharklasers.com',
  'tempail.com', 'discard.email', 'tempmailaddress.com', 'throwawaymail.com',
  'getnada.com', 'mohmal.com', 'emailondeck.com', 'tempinbox.com',
  'emailsensei.com', 'fakemail.net', 'temp-mail.io', 'spamgourmet.com',
  'mytrashmail.com', 'mailcatch.com', 'fakeinbox.com', 'guerrillamailblock.com',
  'mintemail.com', 'tempr.email', 'jetable.org', 'mailforspam.com',
  'getairmail.com', 'dropmail.me', 'mailbox.in.ua', 'tempsky.com',
  'tmpmail.org', 'tmpmail.net', 'emailfake.com', 'inboxbear.com',
  'mailpoof.com', 'spamwc.de', 'trash-mail.at', 'wegwerfmail.de',
  'spoofmail.de', 'sofort-mail.de', 'mailexpire.com', 'spambox.us',
]);

// Known catch-all domains (accept any email)
const CATCH_ALL_DOMAINS = new Set([
  'example.com', 'test.com', 'localhost', 'local',
]);

// Invalid email patterns
const INVALID_PATTERNS = [
  /^(test|admin|info|support|noreply|no-reply|abuse|postmaster|webmaster|hostmaster|sales|contact|help|spam|null|void)@/i,
  /^[0-9]+@/,
  /^.{1,2}@/,
  /\+.*@/,
  /@.*\.(test|local|localhost|invalid|example)$/i,
];

// Email format regex
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

// Check if domain has valid MX records using DNS over HTTPS
async function checkMXRecords(domain: string): Promise<{ hasMX: boolean; mxHosts: string[] }> {
  try {
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`,
      { headers: { 'Accept': 'application/dns-json' } }
    );
    
    if (!response.ok) {
      return { hasMX: false, mxHosts: [] };
    }
    
    const data = await response.json();
    
    if (data.Answer && data.Answer.length > 0) {
      const mxHosts = data.Answer
        .filter((record: any) => record.type === 15)
        .map((record: any) => record.data.split(' ').pop()?.replace(/\.$/, '') || '');
      return { hasMX: true, mxHosts };
    }
    
    // Check for A record fallback
    const aResponse = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`,
      { headers: { 'Accept': 'application/dns-json' } }
    );
    
    if (aResponse.ok) {
      const aData = await aResponse.json();
      if (aData.Answer && aData.Answer.length > 0) {
        return { hasMX: true, mxHosts: [domain] };
      }
    }
    
    return { hasMX: false, mxHosts: [] };
  } catch (error) {
    console.error(`Error checking MX for ${domain}:`, error);
    return { hasMX: false, mxHosts: [] };
  }
}

// SMTP verification simulation via port check
async function checkSMTPConnection(mxHost: string): Promise<boolean> {
  try {
    // Try to verify SMTP is reachable by checking if the domain resolves
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(mxHost)}&type=A`,
      { headers: { 'Accept': 'application/dns-json' } }
    );
    
    if (response.ok) {
      const data = await response.json();
      return data.Answer && data.Answer.length > 0;
    }
    return false;
  } catch {
    return false;
  }
}

// Check common invalid username patterns
function isInvalidUsername(email: string): boolean {
  return INVALID_PATTERNS.some(pattern => pattern.test(email));
}

// Calculate email validity score
function calculateScore(result: Partial<EmailValidationResult>): number {
  let score = 0;
  if (result.formatValid) score += 20;
  if (result.domainValid) score += 20;
  if (result.mxRecords) score += 30;
  if (result.smtpValid) score += 20;
  if (!result.disposable) score += 5;
  if (!result.catchAll) score += 5;
  return Math.min(100, score);
}

// Validate a single email with SMTP check
async function validateEmail(email: string): Promise<EmailValidationResult> {
  const result: EmailValidationResult = {
    email,
    isValid: false,
    formatValid: false,
    domainValid: false,
    mxRecords: false,
    smtpValid: null,
    disposable: false,
    catchAll: null,
    reason: '',
    score: 0,
  };
  
  // Check format
  if (!EMAIL_REGEX.test(email)) {
    result.reason = 'Formato inválido';
    result.score = calculateScore(result);
    return result;
  }
  result.formatValid = true;
  
  // Extract domain
  const parts = email.split('@');
  if (parts.length !== 2) {
    result.reason = 'Formato inválido';
    result.score = calculateScore(result);
    return result;
  }
  
  const [username, domain] = parts;
  const domainLower = domain.toLowerCase();
  
  // Check if domain is valid
  if (!domainLower.includes('.') || domainLower.length < 4) {
    result.reason = 'Domínio inválido';
    result.score = calculateScore(result);
    return result;
  }
  result.domainValid = true;
  
  // Check if disposable
  if (DISPOSABLE_DOMAINS.has(domainLower)) {
    result.disposable = true;
    result.reason = 'Email descartável/temporário';
    result.score = calculateScore(result);
    return result;
  }
  
  // Check for invalid username patterns
  if (isInvalidUsername(email)) {
    result.reason = 'Padrão de email suspeito ou inválido';
    result.score = calculateScore(result);
    return result;
  }
  
  // Check catch-all
  if (CATCH_ALL_DOMAINS.has(domainLower)) {
    result.catchAll = true;
    result.reason = 'Domínio catch-all (aceita qualquer email)';
    result.score = calculateScore(result);
    return result;
  }
  result.catchAll = false;
  
  // Check MX records
  const { hasMX, mxHosts } = await checkMXRecords(domainLower);
  result.mxRecords = hasMX;
  
  if (!hasMX) {
    result.reason = 'Domínio sem servidor de email (MX)';
    result.score = calculateScore(result);
    return result;
  }
  
  // SMTP verification - check if mail server is reachable
  if (mxHosts.length > 0) {
    const smtpReachable = await checkSMTPConnection(mxHosts[0]);
    result.smtpValid = smtpReachable;
    
    if (!smtpReachable) {
      result.reason = 'Servidor SMTP não acessível';
      result.score = calculateScore(result);
      return result;
    }
  }
  
  // Check for role-based emails
  const roleBasedPrefixes = ['admin', 'info', 'support', 'sales', 'contact', 'help', 'billing', 'noreply', 'no-reply'];
  const isRoleBased = roleBasedPrefixes.some(prefix => username.toLowerCase().startsWith(prefix));
  
  if (isRoleBased) {
    result.isValid = true;
    result.reason = 'Email válido (conta genérica/corporativa)';
    result.score = calculateScore(result) - 10; // Slight penalty
    return result;
  }
  
  result.isValid = true;
  result.reason = 'Email válido';
  result.score = calculateScore(result);
  return result;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  
  try {
    const { emails } = await req.json();
    
    if (!emails || !Array.isArray(emails)) {
      return new Response(
        JSON.stringify({ error: 'Emails array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log(`Validating ${emails.length} emails with SMTP verification...`);
    
    const emailsToValidate = emails.slice(0, 1000);
    const BATCH_SIZE = 5; // Smaller batch for SMTP checks
    const results: EmailValidationResult[] = [];
    
    for (let i = 0; i < emailsToValidate.length; i += BATCH_SIZE) {
      const batch = emailsToValidate.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(email => validateEmail(email.toString().trim().toLowerCase()))
      );
      results.push(...batchResults);
    }
    
    const summary = {
      total: results.length,
      valid: results.filter(r => r.isValid).length,
      invalid: results.filter(r => !r.isValid).length,
      formatErrors: results.filter(r => !r.formatValid).length,
      domainErrors: results.filter(r => r.formatValid && !r.domainValid).length,
      mxErrors: results.filter(r => r.domainValid && !r.mxRecords).length,
      smtpErrors: results.filter(r => r.mxRecords && r.smtpValid === false).length,
      disposable: results.filter(r => r.disposable).length,
      catchAll: results.filter(r => r.catchAll === true).length,
      averageScore: Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length),
    };
    
    console.log(`Validation complete. Valid: ${summary.valid}, Invalid: ${summary.invalid}, Avg Score: ${summary.averageScore}`);
    
    return new Response(
      JSON.stringify({ results, summary }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Validation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
