-- Create a function to get employees present today (bypasses RLS)
CREATE OR REPLACE FUNCTION public.get_present_today()
RETURNS TABLE (employee_id uuid, is_currently_active boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT 
    ae.employee_id,
    EXISTS (
      SELECT 1 FROM attendance_entries ae2 
      WHERE ae2.employee_id = ae.employee_id 
      AND ae2.clock_out IS NULL
      AND DATE(ae2.clock_in AT TIME ZONE 'UTC') = CURRENT_DATE
    ) as is_currently_active
  FROM attendance_entries ae
  WHERE DATE(ae.clock_in AT TIME ZONE 'UTC') = CURRENT_DATE
$$;