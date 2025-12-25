-- Add half_day column to leave_requests table
ALTER TABLE public.leave_requests 
ADD COLUMN half_day text DEFAULT 'full' CHECK (half_day IN ('full', 'first_half', 'second_half'));