-- Non-destructive migration: add Clerk user ID mapping to existing public.users table
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS clerk_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_clerk_id
ON public.users (clerk_id)
WHERE clerk_id IS NOT NULL;
