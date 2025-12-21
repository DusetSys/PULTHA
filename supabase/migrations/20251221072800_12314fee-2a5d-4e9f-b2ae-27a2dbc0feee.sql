-- Fix visibility/sync of WhatsApp accounts by adding missing RLS SELECT policies
-- (Users can see their own rows; admins/funcional can see all)

ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can select own social accounts" ON public.social_accounts;
DROP POLICY IF EXISTS "Admins can select all social accounts" ON public.social_accounts;
DROP POLICY IF EXISTS "Users can insert own social accounts" ON public.social_accounts;
DROP POLICY IF EXISTS "Users can update own social accounts" ON public.social_accounts;
DROP POLICY IF EXISTS "Users can delete own social accounts" ON public.social_accounts;

CREATE POLICY "Users can select own social accounts"
ON public.social_accounts
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can select all social accounts"
ON public.social_accounts
FOR SELECT
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'funcional')
);

CREATE POLICY "Users can insert own social accounts"
ON public.social_accounts
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own social accounts"
ON public.social_accounts
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own social accounts"
ON public.social_accounts
FOR DELETE
USING (auth.uid() = user_id);
