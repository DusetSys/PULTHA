-- Create storage bucket for campaign media
INSERT INTO storage.buckets (id, name, public)
VALUES ('campaign-media', 'campaign-media', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for campaign media bucket
CREATE POLICY "Users can upload their own campaign media"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'campaign-media' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own campaign media"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'campaign-media' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own campaign media"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'campaign-media' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Public can view campaign media"
ON storage.objects FOR SELECT
USING (bucket_id = 'campaign-media');