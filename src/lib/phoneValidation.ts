// Phone number validation utilities - INTERNATIONAL

// Country code patterns
const COUNTRY_PATTERNS: Record<string, { name: string; mobile: RegExp; lengths: number[] }> = {
  '1': { name: 'USA/Canadá', mobile: /^[2-9]\d{9}$/, lengths: [10] },
  '7': { name: 'Rússia', mobile: /^9\d{9}$/, lengths: [10] },
  '27': { name: 'África do Sul', mobile: /^[6-8]\d{8}$/, lengths: [9] },
  '33': { name: 'França', mobile: /^[67]\d{8}$/, lengths: [9] },
  '34': { name: 'Espanha', mobile: /^[67]\d{8}$/, lengths: [9] },
  '39': { name: 'Itália', mobile: /^3\d{9}$/, lengths: [10] },
  '44': { name: 'Reino Unido', mobile: /^7[1-9]\d{8}$/, lengths: [10] },
  '49': { name: 'Alemanha', mobile: /^1[5-7]\d{8,9}$/, lengths: [10, 11] },
  '52': { name: 'México', mobile: /^[1-9]\d{9}$/, lengths: [10] },
  '54': { name: 'Argentina', mobile: /^9?\d{10}$/, lengths: [10, 11] },
  '55': { name: 'Brasil', mobile: /^[1-9][1-9]9?\d{8}$/, lengths: [10, 11] },
  '56': { name: 'Chile', mobile: /^9\d{8}$/, lengths: [9] },
  '57': { name: 'Colômbia', mobile: /^3\d{9}$/, lengths: [10] },
  '58': { name: 'Venezuela', mobile: /^4\d{9}$/, lengths: [10] },
  '61': { name: 'Austrália', mobile: /^4\d{8}$/, lengths: [9] },
  '81': { name: 'Japão', mobile: /^[789]0\d{8}$/, lengths: [10] },
  '82': { name: 'Coreia do Sul', mobile: /^1[0-9]\d{7,8}$/, lengths: [9, 10] },
  '86': { name: 'China', mobile: /^1[3-9]\d{9}$/, lengths: [11] },
  '91': { name: 'Índia', mobile: /^[6-9]\d{9}$/, lengths: [10] },
  '351': { name: 'Portugal', mobile: /^9[1236]\d{7}$/, lengths: [9] },
  '966': { name: 'Arábia Saudita', mobile: /^5\d{8}$/, lengths: [9] },
  '971': { name: 'Emirados Árabes', mobile: /^5[024568]\d{7}$/, lengths: [9] },
};

/**
 * Validates an international phone number
 * Supports multiple country formats
 */
export function validatePhoneNumber(phone: string): { valid: boolean; cleaned: string; error?: string; country?: string } {
  if (!phone || phone.trim() === '') {
    return { valid: false, cleaned: '', error: 'Telefone é obrigatório' };
  }

  // Remove all non-digit characters except +
  let cleaned = phone.replace(/[^\d+]/g, '');
  
  // Remove + if present
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }

  // Check minimum length
  if (cleaned.length < 7) {
    return { valid: false, cleaned, error: 'Número muito curto (mínimo 7 dígitos)' };
  }

  // Check maximum length
  if (cleaned.length > 15) {
    return { valid: false, cleaned, error: 'Número muito longo (máximo 15 dígitos)' };
  }

  // Try to detect country code
  let countryCode: string | null = null;
  let nationalNumber = cleaned;
  let countryName = '';

  // Try 3, 2, 1 digit codes
  for (const len of [3, 2, 1]) {
    const potentialCode = cleaned.substring(0, len);
    if (COUNTRY_PATTERNS[potentialCode]) {
      countryCode = potentialCode;
      nationalNumber = cleaned.substring(len);
      countryName = COUNTRY_PATTERNS[potentialCode].name;
      break;
    }
  }

  // If no country code detected, accept as valid (international flexibility)
  if (!countryCode) {
    // For short numbers, might be local - still accept
    if (cleaned.length >= 8) {
      return { valid: true, cleaned, country: 'Internacional' };
    }
    return { valid: false, cleaned, error: 'Formato não reconhecido' };
  }

  // Validate against country pattern
  const countryInfo = COUNTRY_PATTERNS[countryCode];
  if (countryInfo) {
    const validLength = countryInfo.lengths.some(len => nationalNumber.length === len);
    if (!validLength) {
      return { 
        valid: false, 
        cleaned, 
        error: `Tamanho inválido para ${countryName}`,
        country: countryName 
      };
    }
  }

  return { valid: true, cleaned, country: countryName };
}

/**
 * Formats a phone number for display - international support
 */
export function formatPhoneDisplay(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  
  // Brazilian format
  if (cleaned.startsWith('55') && cleaned.length >= 12) {
    const ddd = cleaned.substring(2, 4);
    const part1 = cleaned.substring(4, 9);
    const part2 = cleaned.substring(9);
    return `+55 (${ddd}) ${part1}-${part2}`;
  }
  
  // US/Canada format
  if (cleaned.startsWith('1') && cleaned.length === 11) {
    const area = cleaned.substring(1, 4);
    const part1 = cleaned.substring(4, 7);
    const part2 = cleaned.substring(7);
    return `+1 (${area}) ${part1}-${part2}`;
  }
  
  // UK format
  if (cleaned.startsWith('44') && cleaned.length === 12) {
    const mobile = cleaned.substring(2, 6);
    const part1 = cleaned.substring(6, 9);
    const part2 = cleaned.substring(9);
    return `+44 ${mobile} ${part1} ${part2}`;
  }
  
  // Generic international format
  if (cleaned.length > 8) {
    return `+${cleaned}`;
  }
  
  return phone;
}

/**
 * Detects the country from a phone number
 */
export function detectCountry(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  
  for (const len of [3, 2, 1]) {
    const code = cleaned.substring(0, len);
    if (COUNTRY_PATTERNS[code]) {
      return COUNTRY_PATTERNS[code].name;
    }
  }
  
  return 'Desconhecido';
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
