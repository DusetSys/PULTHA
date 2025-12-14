-- Allow service role to insert campaign logs (for edge function)
CREATE POLICY "Service role can insert logs"
ON public.campaign_logs
FOR INSERT
WITH CHECK (true);