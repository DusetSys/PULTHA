-- Drop the restrictive authenticated-only policy
DROP POLICY IF EXISTS "Authenticated users can view user codes only" ON public.profiles;

-- Create a policy that allows public read of email for login purposes
-- This is needed because the login function needs to lookup email by user_code BEFORE authentication
CREATE POLICY "Allow public lookup for login" 
ON public.profiles 
FOR SELECT 
USING (true);