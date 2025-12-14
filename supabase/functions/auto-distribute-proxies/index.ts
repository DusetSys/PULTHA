import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface DistributionRequest {
  action: 'distribute' | 'preview' | 'clear';
  platformFilter?: string;
  onlyUnassigned?: boolean;
}

interface ProxyWithLoad {
  id: string;
  name: string;
  host: string;
  port: number;
  proxy_type: string;
  username: string | null;
  password: string | null;
  is_healthy: boolean;
  assigned_accounts: number;
}

interface AccountToAssign {
  id: string;
  account_name: string;
  platform: string;
  metadata: Record<string, any> | null;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Não autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify user
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Token inválido' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { action, platformFilter, onlyUnassigned = true }: DistributionRequest = await req.json();
    console.log(`[auto-distribute-proxies] Action: ${action}, Platform: ${platformFilter}, OnlyUnassigned: ${onlyUnassigned}, User: ${user.id}`);

    // Fetch user's active and healthy proxies
    const { data: proxies, error: proxiesError } = await supabase
      .from('proxy_pool')
      .select('id, name, host, port, proxy_type, username, password, is_healthy, assigned_accounts')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .eq('is_healthy', true)
      .order('assigned_accounts', { ascending: true });

    if (proxiesError) {
      console.error('[auto-distribute-proxies] Error fetching proxies:', proxiesError);
      throw proxiesError;
    }

    if (!proxies || proxies.length === 0) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Nenhum proxy ativo e saudável disponível',
        message: 'Adicione proxies ao pool primeiro' 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch accounts to assign proxies
    let accountsQuery = supabase
      .from('social_accounts')
      .select('id, account_name, platform, metadata')
      .eq('user_id', user.id)
      .eq('is_active', true);

    if (platformFilter && platformFilter !== 'all') {
      accountsQuery = accountsQuery.eq('platform', platformFilter);
    }

    const { data: accounts, error: accountsError } = await accountsQuery;

    if (accountsError) {
      console.error('[auto-distribute-proxies] Error fetching accounts:', accountsError);
      throw accountsError;
    }

    if (!accounts || accounts.length === 0) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Nenhuma conta social ativa encontrada',
        message: 'Adicione contas sociais primeiro' 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Filter accounts based on onlyUnassigned
    let accountsToProcess: AccountToAssign[] = accounts as AccountToAssign[];
    if (onlyUnassigned) {
      accountsToProcess = accountsToProcess.filter(acc => !acc.metadata?.proxy_id);
    }

    // Handle different actions
    if (action === 'clear') {
      // Remove proxy from all accounts
      const updates = accounts.map(async (account) => {
        const currentMetadata = account.metadata || {};
        const { proxy_id, proxy_type, proxy_host, proxy_port, proxy_username, proxy_password, proxy_name, ...restMetadata } = currentMetadata;
        
        return supabase
          .from('social_accounts')
          .update({ metadata: restMetadata })
          .eq('id', account.id);
      });

      await Promise.all(updates);

      // Reset proxy assigned counts
      await supabase
        .from('proxy_pool')
        .update({ assigned_accounts: 0 })
        .eq('user_id', user.id);

      console.log(`[auto-distribute-proxies] Cleared proxies from ${accounts.length} accounts`);

      return new Response(JSON.stringify({
        success: true,
        message: `Proxies removidos de ${accounts.length} conta(s)`,
        clearedCount: accounts.length,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'preview') {
      // Calculate distribution without applying
      const proxyLoad: Record<string, { proxy: ProxyWithLoad; accounts: string[] }> = {};
      proxies.forEach(p => {
        proxyLoad[p.id] = { proxy: p as ProxyWithLoad, accounts: [] };
      });

      // Simulate balanced distribution
      const sortedProxies = [...proxies].sort((a, b) => 
        (a.assigned_accounts || 0) - (b.assigned_accounts || 0)
      );

      accountsToProcess.forEach((account, index) => {
        const proxyIndex = index % sortedProxies.length;
        const selectedProxy = sortedProxies[proxyIndex];
        proxyLoad[selectedProxy.id].accounts.push(account.account_name);
      });

      const distribution = Object.values(proxyLoad).map(item => ({
        proxyName: item.proxy.name,
        proxyHost: `${item.proxy.host}:${item.proxy.port}`,
        currentLoad: item.proxy.assigned_accounts || 0,
        newAssignments: item.accounts.length,
        accounts: item.accounts,
      }));

      return new Response(JSON.stringify({
        success: true,
        preview: true,
        totalProxies: proxies.length,
        totalAccounts: accountsToProcess.length,
        distribution,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Action: distribute - Apply balanced distribution
    const proxyAssignments: Record<string, number> = {};
    proxies.forEach(p => {
      proxyAssignments[p.id] = p.assigned_accounts || 0;
    });

    const assignments: { accountId: string; accountName: string; proxyId: string; proxyName: string }[] = [];

    for (const account of accountsToProcess) {
      // Find proxy with lowest load
      const sortedByLoad = Object.entries(proxyAssignments)
        .sort(([, a], [, b]) => a - b);
      
      const [selectedProxyId] = sortedByLoad[0];
      const selectedProxy = proxies.find(p => p.id === selectedProxyId)!;

      // Update account metadata with proxy info
      const currentMetadata = account.metadata || {};
      const updatedMetadata = {
        ...currentMetadata,
        proxy_id: selectedProxy.id,
        proxy_type: selectedProxy.proxy_type,
        proxy_host: selectedProxy.host,
        proxy_port: String(selectedProxy.port),
        proxy_username: selectedProxy.username || "",
        proxy_password: selectedProxy.password || "",
        proxy_name: selectedProxy.name,
        proxy_assigned_at: new Date().toISOString(),
      };

      const { error: updateError } = await supabase
        .from('social_accounts')
        .update({ metadata: updatedMetadata })
        .eq('id', account.id);

      if (updateError) {
        console.error(`[auto-distribute-proxies] Error updating account ${account.id}:`, updateError);
        continue;
      }

      // Update local counter
      proxyAssignments[selectedProxyId]++;
      
      assignments.push({
        accountId: account.id,
        accountName: account.account_name,
        proxyId: selectedProxy.id,
        proxyName: selectedProxy.name,
      });

      console.log(`[auto-distribute-proxies] Assigned proxy ${selectedProxy.name} to account ${account.account_name}`);
    }

    // Update proxy assigned_accounts counts in database
    for (const [proxyId, count] of Object.entries(proxyAssignments)) {
      await supabase
        .from('proxy_pool')
        .update({ assigned_accounts: count })
        .eq('id', proxyId);
    }

    // Log the distribution
    for (const assignment of assignments) {
      await supabase.from('proxy_rotation_logs').insert({
        user_id: user.id,
        proxy_id: assignment.proxyId,
        account_id: assignment.accountId,
        action: 'auto_distribute',
        reason: 'Distribuição automática balanceada',
      });
    }

    console.log(`[auto-distribute-proxies] Successfully distributed ${assignments.length} proxies`);

    return new Response(JSON.stringify({
      success: true,
      message: `Proxies distribuídos para ${assignments.length} conta(s)`,
      totalAssigned: assignments.length,
      assignments: assignments.map(a => ({
        account: a.accountName,
        proxy: a.proxyName,
      })),
      proxyLoads: Object.entries(proxyAssignments).map(([id, count]) => ({
        proxyId: id,
        proxyName: proxies.find(p => p.id === id)?.name,
        assignedAccounts: count,
      })),
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[auto-distribute-proxies] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erro interno do servidor';
    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
