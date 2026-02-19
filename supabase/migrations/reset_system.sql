-- ==============================================================================
-- SYSTEM RESET SCRIPT FOR PRODUCTION
-- ==============================================================================
-- Run this script in the Supabase SQL Editor to clear test data.

-- 1. DELETE ALL LEAVE HISTORY
-- This removes all approved, rejected, and pending requests.
DELETE FROM public.leave_requests;

-- 2. RESET ALL BALANCES (Optional)
-- This resets everyone's leave storage to default (or deletes the rows if you want to remove employees).
-- To simply reset balances to 0 used:
UPDATE public.leave_balances 
SET general_used = 0, flexi_used = 0;

-- 3. REMOVE ALL EMPLOYEES (Extreme Reset)
-- uncomment the lines below if you want to delete ALL employees and keep only the database structure.
-- WARNING: This will remove the HR admin too if not careful.
-- DELETE FROM public.leave_balances;
-- DELETE FROM public.user_roles WHERE role != 'hr'; 

-- ==============================================================================
