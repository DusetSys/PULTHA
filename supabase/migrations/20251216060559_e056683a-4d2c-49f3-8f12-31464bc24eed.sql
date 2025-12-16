-- Create table for browser tabs sync across devices
CREATE TABLE public.browser_tabs_sync (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  tabs jsonb NOT NULL DEFAULT '[]'::jsonb,
  tab_groups jsonb NOT NULL DEFAULT '[]'::jsonb,
  active_tab_id text,
  window_position jsonb DEFAULT '{"x": 50, "y": 50}'::jsonb,
  window_size jsonb DEFAULT '{"width": 1200, "height": 700}'::jsonb,
  is_maximized boolean DEFAULT true,
  last_synced_at timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.browser_tabs_sync ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view own browser tabs"
  ON public.browser_tabs_sync
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own browser tabs"
  ON public.browser_tabs_sync
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own browser tabs"
  ON public.browser_tabs_sync
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own browser tabs"
  ON public.browser_tabs_sync
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_browser_tabs_sync_updated_at
  BEFORE UPDATE ON public.browser_tabs_sync
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for sync
ALTER PUBLICATION supabase_realtime ADD TABLE public.browser_tabs_sync;