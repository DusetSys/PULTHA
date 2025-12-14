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
  disposable: boolean;
  reason: string;
}

// Common disposable email domains
const DISPOSABLE_DOMAINS = new Set([
  'tempmail.com', 'temp-mail.org', 'guerrillamail.com', 'mailinator.com',
  '10minutemail.com', 'throwaway.email', 'fakemailgenerator.com', 'yopmail.com',
  'trashmail.com', 'maildrop.cc', 'mailnesia.com', 'sharklasers.com',
  'tempail.com', 'discard.email', 'tempmailaddress.com', 'throwawaymail.com',
  'getnada.com', 'mohmal.com', 'emailondeck.com', 'tempinbox.com',
  'emailsensei.com', 'fakemail.net', 'temp-mail.io', 'spamgourmet.com',
  'mytrashmail.com', 'mailcatch.com', 'fakeinbox.com', 'guerrillamailblock.com',
  'mintemail.com', 'tempr.email', 'jetable.org', 'mailforspam.com',
]);

// Email format regex
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

// Check if domain has valid MX records using DNS over HTTPS
async function checkMXRecords(domain: string): Promise<boolean> {
  try {
    // Using Google's DNS over HTTPS API
    const response = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`,
      { headers: { 'Accept': 'application/dns-json' } }
    );
    
    if (!response.ok) {
      console.log(`DNS query failed for ${domain}: ${response.status}`);
      return false;
    }
    
    const data = await response.json();
    
    // Check if there are MX records
    if (data.Answer && data.Answer.length > 0) {
      return true;
    }
    
    // If no MX, check for A record (some domains use A records for mail)
    const aResponse = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`,
      { headers: { 'Accept': 'application/dns-json' } }
    );
    
    if (aResponse.ok) {
      const aData = await aResponse.json();
      return aData.Answer && aData.Answer.length > 0;
    }
    
    return false;
  } catch (error) {
    console.error(`Error checking MX for ${domain}:`, error);
    return false;
  }
}

// Validate a single email
async function validateEmail(email: string): Promise<EmailValidationResult> {
  const result: EmailValidationResult = {
    email,
    isValid: false,
    formatValid: false,
    domainValid: false,
    mxRecords: false,
    disposable: false,
    reason: '',
  };
  
  // Check format
  if (!EMAIL_REGEX.test(email)) {
    result.reason = 'Formato inválido';
    return result;
  }
  result.formatValid = true;
  
  // Extract domain
  const parts = email.split('@');
  if (parts.length !== 2) {
    result.reason = 'Formato inválido';
    return result;
  }
  
  const domain = parts[1].toLowerCase();
  
  // Check if domain is valid (has dots, proper TLD)
  if (!domain.includes('.') || domain.length < 4) {
    result.reason = 'Domínio inválido';
    return result;
  }
  result.domainValid = true;
  
  // Check if disposable
  if (DISPOSABLE_DOMAINS.has(domain)) {
    result.disposable = true;
    result.reason = 'Email descartável/temporário';
    return result;
  }
  
  // Check MX records
  const hasMX = await checkMXRecords(domain);
  result.mxRecords = hasMX;
  
  if (!hasMX) {
    result.reason = 'Domínio sem servidor de email (MX)';
    return result;
  }
  
  result.isValid = true;
  result.reason = 'Email válido';
  return result;
}

serve(async (req) => {
  // Handle CORS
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
    
    console.log(`Validating ${emails.length} emails...`);
    
    // Limit batch size
    const emailsToValidate = emails.slice(0, 1000);
    
    // Process in parallel with concurrency limit
    const BATCH_SIZE = 10;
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
      disposable: results.filter(r => r.disposable).length,
    };
    
    console.log(`Validation complete. Valid: ${summary.valid}, Invalid: ${summary.invalid}`);
    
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
