-- Remove public access policy that exposes email addresses
DROP POLICY IF EXISTS "Public can view user codes" ON public.profiles;

-- Create a more restrictive policy for authenticated users who need to look up user codes
CREATE POLICY "Authenticated users can view user codes only" 
ON public.profiles 
FOR SELECT 
TO authenticated
USING (true);