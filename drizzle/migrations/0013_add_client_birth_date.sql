ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS fecha_nacimiento date;
COMMENT ON COLUMN public.clientes.fecha_nacimiento IS 'Fecha de nacimiento capturada en el registro del cliente.';