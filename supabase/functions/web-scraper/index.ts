import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface WebScrapeRequest {
  action: 'search' | 'scrape_page' | 'search_social';
  query?: string;
  url?: string;
  platform?: string;
  location?: {
    city?: string;
    state?: string;
    country?: string;
  };
  category?: string;
  limit?: number;
  userId: string;
  extractTypes?: string[];
}

interface ExtractedContact {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  company?: string;
  industry?: string;
  source_url: string;
  platform: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const request = await req.json() as WebScrapeRequest;
    const { action, query, url, platform, location, category, limit = 50, userId, extractTypes = ['email', 'phone'] } = request;

    console.log(`Web scraper action: ${action}, query: ${query}, platform: ${platform}`);

    let result: any;

    switch (action) {
      case 'search':
        result = await performWebSearch(query || '', location, category, limit, extractTypes);
        break;
      case 'scrape_page':
        if (!url) throw new Error('URL is required for page scraping');
        result = await scrapePage(url, extractTypes);
        break;
      case 'search_social':
        result = await searchSocialMedia(query || '', platform || 'all', location, limit);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    // Save extracted contacts to database
    if (result.contacts && result.contacts.length > 0 && userId) {
      const savedCount = await saveContacts(supabase, result.contacts, userId);
      result.savedCount = savedCount;
    }

    // Log analytics
    await logAnalytics(supabase, userId, action, platform || 'web', query || url || '', result.contacts?.length || 0);

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Web scraper error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function performWebSearch(query: string, location: any, category: string | undefined, limit: number, extractTypes: string[]) {
  const contacts: ExtractedContact[] = [];
  const searchResults: any[] = [];
  
  // Build search query with location
  let searchQuery = query;
  if (location?.city) searchQuery += ` ${location.city}`;
  if (location?.state) searchQuery += ` ${location.state}`;
  if (location?.country) searchQuery += ` ${location.country}`;
  if (category) searchQuery += ` ${category}`;

  // Use DuckDuckGo HTML search (free, no API key needed)
  try {
    const duckResults = await searchDuckDuckGo(searchQuery, limit);
    searchResults.push(...duckResults);
    
    // Extract contacts from each result page
    for (const result of duckResults.slice(0, Math.min(10, limit))) {
      try {
        const pageContacts = await extractContactsFromUrl(result.url, extractTypes);
        for (const contact of pageContacts) {
          contact.source_url = result.url;
          contact.platform = 'web';
          contacts.push(contact);
        }
      } catch (e) {
        console.log(`Failed to extract from ${result.url}:`, e);
      }
    }
  } catch (error) {
    console.error('DuckDuckGo search error:', error);
  }

  // Deduplicate contacts
  const uniqueContacts = deduplicateContacts(contacts);

  return {
    query: searchQuery,
    totalResults: searchResults.length,
    contacts: uniqueContacts,
    searchResults: searchResults.slice(0, 20)
  };
}

async function searchDuckDuckGo(query: string, limit: number): Promise<any[]> {
  const results: any[] = [];
  
  try {
    // DuckDuckGo HTML search
    const encodedQuery = encodeURIComponent(query);
    const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodedQuery}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      }
    });

    const html = await response.text();
    
    // Parse results from HTML
    const resultMatches = html.matchAll(/<a[^>]+class="result__url"[^>]*href="([^"]+)"[^>]*>/g);
    const titleMatches = html.matchAll(/<a[^>]+class="result__a"[^>]*>([^<]+)</g);
    const snippetMatches = html.matchAll(/<a[^>]+class="result__snippet"[^>]*>([^<]*)</g);

    const urls = [...resultMatches].map(m => decodeURIComponent(m[1].replace('/l/?uddg=', '').split('&')[0]));
    const titles = [...titleMatches].map(m => m[1].trim());
    const snippets = [...snippetMatches].map(m => m[1].trim());

    for (let i = 0; i < Math.min(urls.length, limit); i++) {
      let url = urls[i];
      if (!url.startsWith('http')) {
        // Try to extract actual URL from redirect
        const urlMatch = url.match(/https?:\/\/[^\s&]+/);
        if (urlMatch) url = urlMatch[0];
      }
      
      if (url.startsWith('http')) {
        results.push({
          title: titles[i] || 'No title',
          url: url,
          snippet: snippets[i] || '',
          source: 'duckduckgo'
        });
      }
    }

    // If DuckDuckGo parsing fails, try alternative parsing
    if (results.length === 0) {
      const linkMatches = html.matchAll(/href="(https?:\/\/[^"]+)"/g);
      const allLinks = [...linkMatches].map(m => m[1]);
      
      const filteredLinks = allLinks.filter(link => 
        !link.includes('duckduckgo.com') && 
        !link.includes('duck.co') &&
        !link.includes('spreadprivacy')
      );

      for (const link of filteredLinks.slice(0, limit)) {
        results.push({
          title: new URL(link).hostname,
          url: link,
          snippet: '',
          source: 'duckduckgo'
        });
      }
    }
  } catch (error) {
    console.error('DuckDuckGo search error:', error);
  }

  return results;
}

async function scrapePage(url: string, extractTypes: string[]) {
  const contacts = await extractContactsFromUrl(url, extractTypes);
  
  return {
    url,
    contacts: contacts.map(c => ({ ...c, source_url: url, platform: 'web' })),
    extractedAt: new Date().toISOString()
  };
}

async function extractContactsFromUrl(url: string, extractTypes: string[]): Promise<ExtractedContact[]> {
  const contacts: ExtractedContact[] = [];
  
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) return contacts;

    const html = await response.text();
    const contact: ExtractedContact = { source_url: url, platform: 'web' };
    let hasData = false;

    // Extract emails
    if (extractTypes.includes('email')) {
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const emails = [...new Set(html.match(emailRegex) || [])];
      const validEmails = emails.filter(e => 
        !e.includes('example') && 
        !e.includes('your@') &&
        !e.includes('email@') &&
        !e.includes('.png') &&
        !e.includes('.jpg') &&
        e.length < 50
      );
      
      for (const email of validEmails.slice(0, 5)) {
        contacts.push({ ...contact, email, source_url: url, platform: 'web' });
        hasData = true;
      }
    }

    // Extract phone numbers (Brazilian and international)
    if (extractTypes.includes('phone')) {
      const phonePatterns = [
        /\+?55\s*\(?0?\d{2}\)?\s*9?\d{4}[-.\s]?\d{4}/g, // Brazilian
        /\(?\d{2,3}\)?\s*\d{4,5}[-.\s]?\d{4}/g, // Generic
        /\+\d{1,3}[-.\s]?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g, // International
      ];
      
      for (const pattern of phonePatterns) {
        const phones = [...new Set(html.match(pattern) || [])];
        for (const phone of phones.slice(0, 5)) {
          const cleanPhone = phone.replace(/[^\d+]/g, '');
          if (cleanPhone.length >= 10 && cleanPhone.length <= 15) {
            contacts.push({ ...contact, phone: cleanPhone, source_url: url, platform: 'web' });
            hasData = true;
          }
        }
      }
    }

    // Extract addresses (simplified)
    if (extractTypes.includes('address')) {
      const addressPatterns = [
        /(?:Rua|Av\.|Avenida|Travessa|Alameda|Praça)[^,<]{5,100}(?:,\s*\d+)?/gi,
        /\d{5}-?\d{3}/g, // CEP
      ];
      
      for (const pattern of addressPatterns) {
        const addresses = [...new Set(html.match(pattern) || [])];
        for (const address of addresses.slice(0, 3)) {
          contacts.push({ ...contact, address: address.trim(), source_url: url, platform: 'web' });
          hasData = true;
        }
      }
    }

    // Extract company/business name from title or meta
    if (extractTypes.includes('company')) {
      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      if (titleMatch) {
        const company = titleMatch[1].split(/[|\-–—]/)[0].trim();
        if (company.length > 2 && company.length < 100) {
          for (const c of contacts) {
            c.company = company;
          }
        }
      }
    }

  } catch (error) {
    console.log(`Error extracting from ${url}:`, error);
  }

  return contacts;
}

async function searchSocialMedia(query: string, platform: string, location: any, limit: number) {
  const results: any[] = [];
  const contacts: ExtractedContact[] = [];

  // Build social-specific search queries
  const socialQueries: Record<string, string[]> = {
    facebook: [`site:facebook.com ${query}`, `site:fb.com ${query}`],
    instagram: [`site:instagram.com ${query}`],
    linkedin: [`site:linkedin.com/in ${query}`, `site:linkedin.com/company ${query}`],
    twitter: [`site:twitter.com ${query}`, `site:x.com ${query}`],
    youtube: [`site:youtube.com ${query}`],
    tiktok: [`site:tiktok.com ${query}`],
    all: [
      `site:facebook.com ${query}`,
      `site:instagram.com ${query}`,
      `site:linkedin.com ${query}`,
      `site:twitter.com ${query}`,
    ]
  };

  const queries = socialQueries[platform] || socialQueries.all;
  
  let locationQuery = '';
  if (location?.city) locationQuery += ` ${location.city}`;
  if (location?.state) locationQuery += ` ${location.state}`;
  if (location?.country) locationQuery += ` ${location.country}`;

  for (const q of queries) {
    try {
      const searchResults = await searchDuckDuckGo(q + locationQuery, Math.ceil(limit / queries.length));
      
      for (const result of searchResults) {
        // Determine platform from URL
        let detectedPlatform = 'social';
        if (result.url.includes('facebook.com') || result.url.includes('fb.com')) detectedPlatform = 'facebook';
        else if (result.url.includes('instagram.com')) detectedPlatform = 'instagram';
        else if (result.url.includes('linkedin.com')) detectedPlatform = 'linkedin';
        else if (result.url.includes('twitter.com') || result.url.includes('x.com')) detectedPlatform = 'twitter';
        else if (result.url.includes('youtube.com')) detectedPlatform = 'youtube';
        else if (result.url.includes('tiktok.com')) detectedPlatform = 'tiktok';

        // Extract username/profile info from URL
        let username = '';
        try {
          const urlPath = new URL(result.url).pathname;
          const segments = urlPath.split('/').filter(s => s && !['in', 'company', 'p', 'reel', 'watch', 'channel'].includes(s));
          if (segments.length > 0) {
            username = segments[0].replace('@', '');
          }
        } catch (e) {}

        results.push({
          ...result,
          platform: detectedPlatform,
          username
        });

        // Create contact from social profile
        if (username) {
          contacts.push({
            name: result.title?.split(/[|\-–—@]/)[0]?.trim() || username,
            source_url: result.url,
            platform: detectedPlatform,
            company: undefined
          });
        }
      }
    } catch (error) {
      console.error(`Social search error for ${q}:`, error);
    }
  }

  // Deduplicate
  const uniqueResults = results.filter((r, i, arr) => 
    arr.findIndex(x => x.url === r.url) === i
  );

  return {
    query,
    platform,
    location,
    totalResults: uniqueResults.length,
    results: uniqueResults.slice(0, limit),
    contacts: deduplicateContacts(contacts)
  };
}

function deduplicateContacts(contacts: ExtractedContact[]): ExtractedContact[] {
  const seen = new Set<string>();
  return contacts.filter(contact => {
    const key = `${contact.email || ''}-${contact.phone || ''}-${contact.name || ''}`.toLowerCase();
    if (seen.has(key) || key === '--') return false;
    seen.add(key);
    return true;
  });
}

async function saveContacts(supabase: any, contacts: ExtractedContact[], userId: string): Promise<number> {
  let savedCount = 0;

  for (const contact of contacts) {
    try {
      // Check if contact already exists (by email or phone)
      let existing = null;
      
      if (contact.email) {
        const { data } = await supabase
          .from('contacts')
          .select('id')
          .eq('user_id', userId)
          .eq('email', contact.email)
          .single();
        existing = data;
      }
      
      if (!existing && contact.phone) {
        const { data } = await supabase
          .from('contacts')
          .select('id')
          .eq('user_id', userId)
          .eq('phone', contact.phone)
          .single();
        existing = data;
      }

      if (!existing) {
        const { error } = await supabase
          .from('contacts')
          .insert({
            user_id: userId,
            name: contact.name || contact.company || 'Contato Web',
            email: contact.email,
            phone: contact.phone,
            notes: contact.address ? `Endereço: ${contact.address}` : undefined,
            platform: contact.platform,
            source: 'web_scraping',
            source_group: contact.source_url,
            scraped_at: new Date().toISOString(),
            status: 'active'
          });

        if (!error) savedCount++;
      }
    } catch (error) {
      console.log('Error saving contact:', error);
    }
  }

  return savedCount;
}

async function logAnalytics(supabase: any, userId: string, actionType: string, platform: string, target: string, recordsExtracted: number) {
  try {
    await supabase
      .from('scraping_analytics')
      .insert({
        user_id: userId,
        action_type: actionType,
        platform,
        target_identifier: target.substring(0, 200),
        records_extracted: recordsExtracted,
        success_rate: recordsExtracted > 0 ? 100 : 0
      });
  } catch (error) {
    console.log('Error logging analytics:', error);
  }
}
