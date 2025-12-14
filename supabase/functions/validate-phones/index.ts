import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PhoneValidationResult {
  phone: string;
  isValid: boolean;
  formatted: string;
  countryCode: string;
  countryName: string;
  nationalNumber: string;
  lineType: 'mobile' | 'landline' | 'voip' | 'toll_free' | 'premium' | 'unknown';
  carrier: string;
  region: string;
  score: number;
  reason: string;
}

// Country codes and their phone patterns
const COUNTRY_DATA: Record<string, { name: string; code: string; mobile: RegExp; landline?: RegExp; lengths: number[] }> = {
  '1': { name: 'USA/Canadá', code: 'US', mobile: /^[2-9]\d{2}[2-9]\d{6}$/, lengths: [10] },
  '7': { name: 'Rússia', code: 'RU', mobile: /^9\d{9}$/, landline: /^[3-8]\d{9}$/, lengths: [10] },
  '20': { name: 'Egito', code: 'EG', mobile: /^1[0-2]\d{8}$/, lengths: [10] },
  '27': { name: 'África do Sul', code: 'ZA', mobile: /^[6-8]\d{8}$/, lengths: [9] },
  '30': { name: 'Grécia', code: 'GR', mobile: /^69\d{8}$/, lengths: [10] },
  '31': { name: 'Holanda', code: 'NL', mobile: /^6\d{8}$/, lengths: [9] },
  '32': { name: 'Bélgica', code: 'BE', mobile: /^4[5-9]\d{7}$/, lengths: [9] },
  '33': { name: 'França', code: 'FR', mobile: /^[67]\d{8}$/, lengths: [9] },
  '34': { name: 'Espanha', code: 'ES', mobile: /^[67]\d{8}$/, lengths: [9] },
  '36': { name: 'Hungria', code: 'HU', mobile: /^[237]\d{8}$/, lengths: [9] },
  '39': { name: 'Itália', code: 'IT', mobile: /^3\d{9}$/, lengths: [10] },
  '40': { name: 'Romênia', code: 'RO', mobile: /^7\d{8}$/, lengths: [9] },
  '41': { name: 'Suíça', code: 'CH', mobile: /^7[6-9]\d{7}$/, lengths: [9] },
  '43': { name: 'Áustria', code: 'AT', mobile: /^6[5-7]\d{7,10}$/, lengths: [10, 11, 12, 13] },
  '44': { name: 'Reino Unido', code: 'GB', mobile: /^7[1-9]\d{8}$/, lengths: [10] },
  '45': { name: 'Dinamarca', code: 'DK', mobile: /^[2-9]\d{7}$/, lengths: [8] },
  '46': { name: 'Suécia', code: 'SE', mobile: /^7[02369]\d{7}$/, lengths: [9] },
  '47': { name: 'Noruega', code: 'NO', mobile: /^[49]\d{7}$/, lengths: [8] },
  '48': { name: 'Polônia', code: 'PL', mobile: /^[5-8]\d{8}$/, lengths: [9] },
  '49': { name: 'Alemanha', code: 'DE', mobile: /^1[5-7]\d{8,9}$/, lengths: [10, 11] },
  '51': { name: 'Peru', code: 'PE', mobile: /^9\d{8}$/, lengths: [9] },
  '52': { name: 'México', code: 'MX', mobile: /^[1-9]\d{9}$/, lengths: [10] },
  '53': { name: 'Cuba', code: 'CU', mobile: /^5\d{7}$/, lengths: [8] },
  '54': { name: 'Argentina', code: 'AR', mobile: /^9\d{10}$/, lengths: [11] },
  '55': { name: 'Brasil', code: 'BR', mobile: /^[1-9][1-9]9\d{8}$/, landline: /^[1-9][1-9][2-5]\d{7}$/, lengths: [10, 11] },
  '56': { name: 'Chile', code: 'CL', mobile: /^9\d{8}$/, lengths: [9] },
  '57': { name: 'Colômbia', code: 'CO', mobile: /^3\d{9}$/, lengths: [10] },
  '58': { name: 'Venezuela', code: 'VE', mobile: /^4\d{9}$/, lengths: [10] },
  '60': { name: 'Malásia', code: 'MY', mobile: /^1\d{8,9}$/, lengths: [9, 10] },
  '61': { name: 'Austrália', code: 'AU', mobile: /^4\d{8}$/, lengths: [9] },
  '62': { name: 'Indonésia', code: 'ID', mobile: /^8\d{9,10}$/, lengths: [10, 11] },
  '63': { name: 'Filipinas', code: 'PH', mobile: /^9\d{9}$/, lengths: [10] },
  '64': { name: 'Nova Zelândia', code: 'NZ', mobile: /^2\d{7,9}$/, lengths: [8, 9, 10] },
  '65': { name: 'Singapura', code: 'SG', mobile: /^[89]\d{7}$/, lengths: [8] },
  '66': { name: 'Tailândia', code: 'TH', mobile: /^[689]\d{8}$/, lengths: [9] },
  '81': { name: 'Japão', code: 'JP', mobile: /^[789]0\d{8}$/, lengths: [10] },
  '82': { name: 'Coreia do Sul', code: 'KR', mobile: /^1[0-9]\d{7,8}$/, lengths: [9, 10] },
  '84': { name: 'Vietnã', code: 'VN', mobile: /^[389]\d{8}$/, lengths: [9] },
  '86': { name: 'China', code: 'CN', mobile: /^1[3-9]\d{9}$/, lengths: [11] },
  '90': { name: 'Turquia', code: 'TR', mobile: /^5\d{9}$/, lengths: [10] },
  '91': { name: 'Índia', code: 'IN', mobile: /^[6-9]\d{9}$/, lengths: [10] },
  '92': { name: 'Paquistão', code: 'PK', mobile: /^3\d{9}$/, lengths: [10] },
  '93': { name: 'Afeganistão', code: 'AF', mobile: /^7\d{8}$/, lengths: [9] },
  '94': { name: 'Sri Lanka', code: 'LK', mobile: /^7\d{8}$/, lengths: [9] },
  '95': { name: 'Mianmar', code: 'MM', mobile: /^9\d{8,9}$/, lengths: [9, 10] },
  '98': { name: 'Irã', code: 'IR', mobile: /^9\d{9}$/, lengths: [10] },
  '212': { name: 'Marrocos', code: 'MA', mobile: /^[67]\d{8}$/, lengths: [9] },
  '213': { name: 'Argélia', code: 'DZ', mobile: /^[567]\d{8}$/, lengths: [9] },
  '216': { name: 'Tunísia', code: 'TN', mobile: /^[259]\d{7}$/, lengths: [8] },
  '234': { name: 'Nigéria', code: 'NG', mobile: /^[789]\d{9}$/, lengths: [10] },
  '254': { name: 'Quênia', code: 'KE', mobile: /^7\d{8}$/, lengths: [9] },
  '255': { name: 'Tanzânia', code: 'TZ', mobile: /^[67]\d{8}$/, lengths: [9] },
  '256': { name: 'Uganda', code: 'UG', mobile: /^7\d{8}$/, lengths: [9] },
  '351': { name: 'Portugal', code: 'PT', mobile: /^9[1236]\d{7}$/, lengths: [9] },
  '352': { name: 'Luxemburgo', code: 'LU', mobile: /^6[269]\d{6}$/, lengths: [8] },
  '353': { name: 'Irlanda', code: 'IE', mobile: /^8[35-9]\d{7}$/, lengths: [9] },
  '354': { name: 'Islândia', code: 'IS', mobile: /^[678]\d{6}$/, lengths: [7] },
  '358': { name: 'Finlândia', code: 'FI', mobile: /^[45]\d{8,9}$/, lengths: [9, 10] },
  '370': { name: 'Lituânia', code: 'LT', mobile: /^6\d{7}$/, lengths: [8] },
  '371': { name: 'Letônia', code: 'LV', mobile: /^2\d{7}$/, lengths: [8] },
  '372': { name: 'Estônia', code: 'EE', mobile: /^5\d{6,7}$/, lengths: [7, 8] },
  '380': { name: 'Ucrânia', code: 'UA', mobile: /^[5679]\d{8}$/, lengths: [9] },
  '381': { name: 'Sérvia', code: 'RS', mobile: /^6\d{7,8}$/, lengths: [8, 9] },
  '385': { name: 'Croácia', code: 'HR', mobile: /^9[1-9]\d{6,7}$/, lengths: [8, 9] },
  '386': { name: 'Eslovênia', code: 'SI', mobile: /^[3-7]\d{7}$/, lengths: [8] },
  '420': { name: 'República Tcheca', code: 'CZ', mobile: /^[67]\d{8}$/, lengths: [9] },
  '421': { name: 'Eslováquia', code: 'SK', mobile: /^9\d{8}$/, lengths: [9] },
  '502': { name: 'Guatemala', code: 'GT', mobile: /^[45]\d{7}$/, lengths: [8] },
  '503': { name: 'El Salvador', code: 'SV', mobile: /^[67]\d{7}$/, lengths: [8] },
  '504': { name: 'Honduras', code: 'HN', mobile: /^[389]\d{7}$/, lengths: [8] },
  '505': { name: 'Nicarágua', code: 'NI', mobile: /^[578]\d{7}$/, lengths: [8] },
  '506': { name: 'Costa Rica', code: 'CR', mobile: /^[568]\d{7}$/, lengths: [8] },
  '507': { name: 'Panamá', code: 'PA', mobile: /^6\d{7}$/, lengths: [8] },
  '509': { name: 'Haiti', code: 'HT', mobile: /^[34]\d{7}$/, lengths: [8] },
  '591': { name: 'Bolívia', code: 'BO', mobile: /^[67]\d{7}$/, lengths: [8] },
  '593': { name: 'Equador', code: 'EC', mobile: /^9\d{8}$/, lengths: [9] },
  '595': { name: 'Paraguai', code: 'PY', mobile: /^9\d{8}$/, lengths: [9] },
  '598': { name: 'Uruguai', code: 'UY', mobile: /^9\d{7}$/, lengths: [8] },
  '880': { name: 'Bangladesh', code: 'BD', mobile: /^1\d{9}$/, lengths: [10] },
  '886': { name: 'Taiwan', code: 'TW', mobile: /^9\d{8}$/, lengths: [9] },
  '960': { name: 'Maldivas', code: 'MV', mobile: /^[79]\d{6}$/, lengths: [7] },
  '961': { name: 'Líbano', code: 'LB', mobile: /^[37]\d{7}$/, lengths: [8] },
  '962': { name: 'Jordânia', code: 'JO', mobile: /^7[789]\d{7}$/, lengths: [9] },
  '963': { name: 'Síria', code: 'SY', mobile: /^9\d{8}$/, lengths: [9] },
  '964': { name: 'Iraque', code: 'IQ', mobile: /^7[5-9]\d{8}$/, lengths: [10] },
  '965': { name: 'Kuwait', code: 'KW', mobile: /^[569]\d{7}$/, lengths: [8] },
  '966': { name: 'Arábia Saudita', code: 'SA', mobile: /^5\d{8}$/, lengths: [9] },
  '967': { name: 'Iêmen', code: 'YE', mobile: /^7\d{8}$/, lengths: [9] },
  '968': { name: 'Omã', code: 'OM', mobile: /^[79]\d{7}$/, lengths: [8] },
  '970': { name: 'Palestina', code: 'PS', mobile: /^5\d{8}$/, lengths: [9] },
  '971': { name: 'Emirados Árabes', code: 'AE', mobile: /^5[024568]\d{7}$/, lengths: [9] },
  '972': { name: 'Israel', code: 'IL', mobile: /^5\d{8}$/, lengths: [9] },
  '973': { name: 'Bahrein', code: 'BH', mobile: /^3\d{7}$/, lengths: [8] },
  '974': { name: 'Qatar', code: 'QA', mobile: /^[3567]\d{7}$/, lengths: [8] },
  '977': { name: 'Nepal', code: 'NP', mobile: /^9[78]\d{8}$/, lengths: [10] },
  '992': { name: 'Tajiquistão', code: 'TJ', mobile: /^9\d{8}$/, lengths: [9] },
  '993': { name: 'Turcomenistão', code: 'TM', mobile: /^6\d{7}$/, lengths: [8] },
  '994': { name: 'Azerbaijão', code: 'AZ', mobile: /^[4567]\d{8}$/, lengths: [9] },
  '995': { name: 'Geórgia', code: 'GE', mobile: /^5\d{8}$/, lengths: [9] },
  '996': { name: 'Quirguistão', code: 'KG', mobile: /^[57]\d{8}$/, lengths: [9] },
  '998': { name: 'Uzbequistão', code: 'UZ', mobile: /^9\d{8}$/, lengths: [9] },
};

// Carrier patterns for popular countries
const CARRIER_PATTERNS: Record<string, Record<string, RegExp>> = {
  'BR': {
    'Vivo': /^55\d{2}9[7-9]/,
    'Claro': /^55\d{2}9[1-4]/,
    'TIM': /^55\d{2}9[5-6]/,
    'Oi': /^55\d{2}9[8-9]/,
  },
  'US': {
    'AT&T': /^1[2-9]\d{2}[2-9]/,
    'Verizon': /^1[2-9]\d{2}[2-9]/,
    'T-Mobile': /^1[2-9]\d{2}[2-9]/,
  },
  'MX': {
    'Telcel': /^52[1-9]/,
    'Movistar': /^52[1-9]/,
    'AT&T': /^52[1-9]/,
  },
};

function detectCountryCode(phone: string): { code: string; nationalNumber: string } | null {
  const cleaned = phone.replace(/\D/g, '');
  
  // Try 3-digit codes first, then 2, then 1
  for (const len of [3, 2, 1]) {
    const potentialCode = cleaned.substring(0, len);
    if (COUNTRY_DATA[potentialCode]) {
      return {
        code: potentialCode,
        nationalNumber: cleaned.substring(len),
      };
    }
  }
  
  return null;
}

function detectLineType(countryCode: string, nationalNumber: string): 'mobile' | 'landline' | 'voip' | 'toll_free' | 'premium' | 'unknown' {
  const countryInfo = COUNTRY_DATA[countryCode];
  if (!countryInfo) return 'unknown';
  
  if (countryInfo.mobile.test(nationalNumber)) return 'mobile';
  if (countryInfo.landline?.test(nationalNumber)) return 'landline';
  
  // Check for toll-free patterns
  if (/^800/.test(nationalNumber)) return 'toll_free';
  if (/^900/.test(nationalNumber)) return 'premium';
  
  return 'unknown';
}

function detectCarrier(countryCode: string, fullNumber: string): string {
  const countryInfo = COUNTRY_DATA[countryCode];
  if (!countryInfo) return 'Desconhecida';
  
  const carriers = CARRIER_PATTERNS[countryInfo.code];
  if (!carriers) return 'Desconhecida';
  
  for (const [carrier, pattern] of Object.entries(carriers)) {
    if (pattern.test(fullNumber)) {
      return carrier;
    }
  }
  
  return 'Desconhecida';
}

function formatInternationalPhone(countryCode: string, nationalNumber: string): string {
  return `+${countryCode} ${nationalNumber}`;
}

function calculateScore(result: Partial<PhoneValidationResult>): number {
  let score = 0;
  if (result.isValid) score += 40;
  if (result.lineType === 'mobile') score += 30;
  if (result.lineType === 'landline') score += 20;
  if (result.carrier !== 'Desconhecida') score += 15;
  if (result.countryName) score += 15;
  return Math.min(100, score);
}

async function validatePhone(phone: string): Promise<PhoneValidationResult> {
  const result: PhoneValidationResult = {
    phone,
    isValid: false,
    formatted: '',
    countryCode: '',
    countryName: '',
    nationalNumber: '',
    lineType: 'unknown',
    carrier: 'Desconhecida',
    region: '',
    score: 0,
    reason: '',
  };
  
  // Clean the phone number
  let cleaned = phone.replace(/\D/g, '');
  
  // Handle + prefix
  if (phone.trim().startsWith('+')) {
    // Number already has country code
  } else if (cleaned.length <= 11 && cleaned.length >= 10) {
    // Might be a local number - but we can't assume country
    // Return as-is for now
  }
  
  if (cleaned.length < 7) {
    result.reason = 'Número muito curto';
    result.score = calculateScore(result);
    return result;
  }
  
  if (cleaned.length > 15) {
    result.reason = 'Número muito longo';
    result.score = calculateScore(result);
    return result;
  }
  
  // Detect country code
  const detected = detectCountryCode(cleaned);
  
  if (!detected) {
    result.reason = 'Código de país não reconhecido';
    result.formatted = `+${cleaned}`;
    result.score = calculateScore(result);
    return result;
  }
  
  result.countryCode = detected.code;
  result.nationalNumber = detected.nationalNumber;
  
  const countryInfo = COUNTRY_DATA[detected.code];
  result.countryName = countryInfo?.name || 'Desconhecido';
  
  // Validate length
  if (countryInfo && !countryInfo.lengths.includes(detected.nationalNumber.length)) {
    result.reason = `Tamanho inválido para ${result.countryName} (esperado: ${countryInfo.lengths.join(' ou ')} dígitos)`;
    result.formatted = formatInternationalPhone(detected.code, detected.nationalNumber);
    result.score = calculateScore(result);
    return result;
  }
  
  // Detect line type
  result.lineType = detectLineType(detected.code, detected.nationalNumber);
  
  // Detect carrier
  result.carrier = detectCarrier(detected.code, cleaned);
  
  // Format the number
  result.formatted = formatInternationalPhone(detected.code, detected.nationalNumber);
  
  result.isValid = true;
  result.reason = `Número ${result.lineType === 'mobile' ? 'móvel' : result.lineType === 'landline' ? 'fixo' : ''} válido`;
  result.score = calculateScore(result);
  
  return result;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  
  try {
    const { phones } = await req.json();
    
    if (!phones || !Array.isArray(phones)) {
      return new Response(
        JSON.stringify({ error: 'Phones array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log(`Validating ${phones.length} phones internationally...`);
    
    const phonesToValidate = phones.slice(0, 1000);
    const results: PhoneValidationResult[] = [];
    
    for (const phone of phonesToValidate) {
      const result = await validatePhone(phone.toString().trim());
      results.push(result);
    }
    
    // Group by country
    const byCountry: Record<string, number> = {};
    const byLineType: Record<string, number> = { mobile: 0, landline: 0, voip: 0, toll_free: 0, premium: 0, unknown: 0 };
    
    for (const r of results) {
      if (r.countryName) {
        byCountry[r.countryName] = (byCountry[r.countryName] || 0) + 1;
      }
      byLineType[r.lineType]++;
    }
    
    const summary = {
      total: results.length,
      valid: results.filter(r => r.isValid).length,
      invalid: results.filter(r => !r.isValid).length,
      mobile: byLineType.mobile,
      landline: byLineType.landline,
      unknown: byLineType.unknown,
      averageScore: Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length),
      byCountry,
      byLineType,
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
