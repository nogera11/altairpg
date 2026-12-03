ALTER TABLE public.pagos DROP CONSTRAINT pagos_monto_check;
ALTER TABLE public.pagos ADD CONSTRAINT pagos_monto_check CHECK (monto >= 0);