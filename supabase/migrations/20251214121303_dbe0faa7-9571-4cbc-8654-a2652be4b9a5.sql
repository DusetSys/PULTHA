-- Enable realtime for notifications and keyword_mentions tables
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.keyword_mentions REPLICA IDENTITY FULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.keyword_mentions;