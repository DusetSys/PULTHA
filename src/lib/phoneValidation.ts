// Phone number validation utilities

/**
 * Validates a phone number format for WhatsApp/SMS
 * Accepts formats: +5511999999999, 5511999999999, 11999999999, (11)99999-9999
 * Returns cleaned number (only digits with country code) or null if invalid
 */
export function validatePhoneNumber(phone: string): { valid: boolean; cleaned: string; error?: string } {
  if (!phone || phone.trim() === '') {
    return { valid: false, cleaned: '', error: 'Telefone é obrigatório' };
  }

  // Remove all non-digit characters
  const cleaned = phone.replace(/\D/g, '');

  // Check minimum length (at least 10 digits for Brazilian numbers)
  if (cleaned.length < 10) {
    return { valid: false, cleaned, error: 'Telefone muito curto (mínimo 10 dígitos)' };
  }

  // Check maximum length (max 15 digits for international)
  if (cleaned.length > 15) {
    return { valid: false, cleaned, error: 'Telefone muito longo (máximo 15 dígitos)' };
  }

  // If it's a Brazilian number without country code, add it
  let finalNumber = cleaned;
  if (cleaned.length === 10 || cleaned.length === 11) {
    // Brazilian number without country code
    finalNumber = '55' + cleaned;
  }

  // Validate Brazilian number format (55 + DDD + number)
  if (finalNumber.startsWith('55')) {
    const ddd = finalNumber.substring(2, 4);
    const dddNum = parseInt(ddd, 10);
    
    // Valid Brazilian DDDs are between 11 and 99
    if (dddNum < 11 || dddNum > 99) {
      return { valid: false, cleaned: finalNumber, error: `DDD inválido: ${ddd}` };
    }

    // Check if it's a mobile number (9 digits starting with 9)
    const localNumber = finalNumber.substring(4);
    if (localNumber.length === 9 && !localNumber.startsWith('9')) {
      return { valid: false, cleaned: finalNumber, error: 'Número de celular deve começar com 9' };
    }
  }

  return { valid: true, cleaned: finalNumber };
}

/**
 * Formats a phone number for display
 */
export function formatPhoneDisplay(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  
  if (cleaned.startsWith('55') && cleaned.length >= 12) {
    // Brazilian format: +55 (11) 99999-9999
    const ddd = cleaned.substring(2, 4);
    const part1 = cleaned.substring(4, 9);
    const part2 = cleaned.substring(9);
    return `+55 (${ddd}) ${part1}-${part2}`;
  }
  
  // Generic international format
  if (cleaned.length > 10) {
    return `+${cleaned}`;
  }
  
  return phone;
}

/**
 * Validates a Telegram username or chat ID
 */
export function validateTelegramContact(contact: string): { valid: boolean; cleaned: string; error?: string } {
  if (!contact || contact.trim() === '') {
    return { valid: false, cleaned: '', error: 'Username ou Chat ID é obrigatório' };
  }

  const trimmed = contact.trim();

  // If it's a numeric chat ID
  if (/^\d+$/.test(trimmed)) {
    return { valid: true, cleaned: trimmed };
  }

  // If it's a username (with or without @)
  const username = trimmed.startsWith('@') ? trimmed.substring(1) : trimmed;
  
  // Telegram usernames: 5-32 characters, alphanumeric and underscores
  if (!/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(username)) {
    return { 
      valid: false, 
      cleaned: username, 
      error: 'Username inválido (5-32 caracteres, apenas letras, números e _)' 
    };
  }

  return { valid: true, cleaned: username };
}

/**
 * Batch validates contacts for a campaign
 */
export function validateContactsForCampaign(
  contacts: Array<{ id: string; phone?: string; username?: string; name?: string }>,
  platform: 'whatsapp' | 'telegram'
): { valid: Array<typeof contacts[0]>; invalid: Array<{ contact: typeof contacts[0]; error: string }> } {
  const valid: typeof contacts = [];
  const invalid: Array<{ contact: typeof contacts[0]; error: string }> = [];

  for (const contact of contacts) {
    if (platform === 'whatsapp') {
      if (!contact.phone) {
        invalid.push({ contact, error: 'Sem número de telefone' });
        continue;
      }
      const result = validatePhoneNumber(contact.phone);
      if (result.valid) {
        valid.push({ ...contact, phone: result.cleaned });
      } else {
        invalid.push({ contact, error: result.error || 'Telefone inválido' });
      }
    } else if (platform === 'telegram') {
      const identifier = contact.username || contact.phone;
      if (!identifier) {
        invalid.push({ contact, error: 'Sem username ou chat ID' });
        continue;
      }
      const result = validateTelegramContact(identifier);
      if (result.valid) {
        valid.push({ ...contact, username: result.cleaned });
      } else {
        invalid.push({ contact, error: result.error || 'Contato inválido' });
      }
    }
  }

  return { valid, invalid };
}
