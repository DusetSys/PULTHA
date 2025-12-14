-- Create audio library table for storing generated audio
CREATE TABLE public.audio_library (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  audio_type TEXT NOT NULL CHECK (audio_type IN ('tts', 'sfx', 'music')),
  audio_content TEXT NOT NULL, -- base64 encoded audio
  voice_id TEXT,
  language TEXT,
  duration_seconds INTEGER,
  prompt TEXT,
  tags TEXT[],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.audio_library ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own audio" 
ON public.audio_library 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own audio" 
ON public.audio_library 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own audio" 
ON public.audio_library 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own audio" 
ON public.audio_library 
FOR DELETE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_audio_library_updated_at
BEFORE UPDATE ON public.audio_library
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();