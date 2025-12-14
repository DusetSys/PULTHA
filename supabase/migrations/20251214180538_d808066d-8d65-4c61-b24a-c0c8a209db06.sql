-- Add owner_user_id to allow approved users to create referral codes
ALTER TABLE referral_codes ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id);

-- Update RLS to allow approved users to create their own referral codes
DROP POLICY IF EXISTS "Approved users can create own referral codes" ON referral_codes;
CREATE POLICY "Approved users can create own referral codes"
ON referral_codes FOR INSERT
WITH CHECK (
  auth.uid() = owner_user_id AND
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_approved = true)
);

DROP POLICY IF EXISTS "Users can view own referral codes" ON referral_codes;
CREATE POLICY "Users can view own referral codes"
ON referral_codes FOR SELECT
USING (owner_user_id = auth.uid() OR has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Users can update own referral codes" ON referral_codes;
CREATE POLICY "Users can update own referral codes"
ON referral_codes FOR UPDATE
USING (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own referral codes" ON referral_codes;
CREATE POLICY "Users can delete own referral codes"
ON referral_codes FOR DELETE
USING (owner_user_id = auth.uid());

-- Create admin functions for user management
CREATE OR REPLACE FUNCTION public.admin_add_credits(p_user_id uuid, p_amount numeric, p_description text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_balance numeric;
BEGIN
  -- Get current balance
  SELECT balance INTO current_balance FROM user_credits WHERE user_id = p_user_id;
  
  IF current_balance IS NULL THEN
    -- Create credit record if doesn't exist
    INSERT INTO user_credits (user_id, balance, total_spent)
    VALUES (p_user_id, p_amount, 0);
    current_balance := p_amount;
  ELSE
    -- Update balance
    UPDATE user_credits SET balance = balance + p_amount, updated_at = now() WHERE user_id = p_user_id;
    current_balance := current_balance + p_amount;
  END IF;
  
  -- Create transaction record
  INSERT INTO credit_transactions (user_id, amount, balance_after, type, description)
  VALUES (p_user_id, p_amount, current_balance, 'credit', p_description);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_toggle_user_block(p_user_id uuid, p_blocked boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE profiles SET is_blocked = p_blocked, updated_at = now() WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_change_user_role(p_user_id uuid, p_role app_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE user_roles SET role = p_role WHERE user_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Block and unapprove
  UPDATE profiles SET is_blocked = true, is_approved = false, updated_at = now() WHERE id = p_user_id;
  
  -- Delete pending approval if exists
  DELETE FROM pending_user_approvals WHERE user_id = p_user_id;
END;
$$;