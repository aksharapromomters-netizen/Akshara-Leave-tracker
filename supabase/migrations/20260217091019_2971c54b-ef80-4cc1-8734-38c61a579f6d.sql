
-- Add rejection_reason column to leave_requests
ALTER TABLE public.leave_requests ADD COLUMN IF NOT EXISTS rejection_reason text;
