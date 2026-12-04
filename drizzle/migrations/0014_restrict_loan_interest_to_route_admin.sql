ALTER TABLE public.prestamos ALTER COLUMN interes SET DEFAULT 20;

CREATE FUNCTION public.guard_loan_interest()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF public.has_role(auth.uid(), 'admin_ruta'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.interes IS DISTINCT FROM 20::numeric) THEN
    RAISE EXCEPTION 'Solo el administrador de ruta puede cambiar el interés del préstamo.' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.interes IS DISTINCT FROM OLD.interes THEN
      RAISE EXCEPTION 'Solo el administrador de ruta puede cambiar el interés del préstamo.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_loan_interest() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guard_loan_interest() TO authenticated, service_role;
CREATE TRIGGER enforce_loan_interest
BEFORE INSERT OR UPDATE ON public.prestamos
FOR EACH ROW EXECUTE FUNCTION public.guard_loan_interest();