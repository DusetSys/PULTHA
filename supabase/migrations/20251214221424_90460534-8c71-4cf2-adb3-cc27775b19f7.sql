-- Add voice and STT language columns to user_preferences
ALTER TABLE public.user_preferences 
ADD COLUMN selected_voice text DEFAULT 'nPczCjzI2devNBz1zQrb',
ADD COLUMN stt_language text DEFAULT 'pt';