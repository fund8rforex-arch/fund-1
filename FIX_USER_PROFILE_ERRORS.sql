-- ============================================================
-- CRITICAL FIX: User Profile Infinite Recursion Error
-- Execute this SQL in Supabase Dashboard for cjjobdopkkbwexfxwosb
-- ============================================================
-- Dashboard URL: https://supabase.com/dashboard/project/cjjobdopkkbwexfxwosb/sql/new
-- ============================================================

-- Step 1: Drop all existing problematic policies on user_profile
DROP POLICY IF EXISTS "Users can read own profile" ON user_profile;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profile;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profile;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON user_profile;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON user_profile;
DROP POLICY IF EXISTS "Enable update for users based on user_id" ON user_profile;
DROP POLICY IF EXISTS "user_profile_select_own" ON user_profile;
DROP POLICY IF EXISTS "user_profile_insert_own" ON user_profile;
DROP POLICY IF EXISTS "user_profile_update_own" ON user_profile;

-- Step 2: Disable and re-enable RLS
ALTER TABLE user_profile DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_profile ENABLE ROW LEVEL SECURITY;

-- Step 3: Create simple, non-recursive policies

-- Allow users to read their own profile
CREATE POLICY "user_profile_select_own"
  ON user_profile
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Allow users to insert their own profile
CREATE POLICY "user_profile_insert_own"
  ON user_profile
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Allow users to update their own profile
CREATE POLICY "user_profile_update_own"
  ON user_profile
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Step 4: Grant necessary permissions
GRANT SELECT, INSERT, UPDATE ON user_profile TO authenticated;
GRANT ALL ON user_profile TO service_role;

-- Step 5: Add missing columns to support_tickets if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'support_tickets' AND column_name = 'user_email'
  ) THEN
    ALTER TABLE support_tickets ADD COLUMN user_email TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'support_tickets' AND column_name = 'user_name'
  ) THEN
    ALTER TABLE support_tickets ADD COLUMN user_name TEXT;
  END IF;
END $$;

-- Verify the fix
SELECT 'Setup complete! User profile policies fixed.' as status;
