ALTER TABLE public.aportes_capital DROP CONSTRAINT aportes_capital_monto_check;
ALTER TABLE public.aportes_capital ADD CONSTRAINT aportes_capital_monto_check CHECK (monto <> 0);
COMMENT ON COLUMN public.aportes_capital.monto IS 'Movimiento de capital: positivo para agregar, negativo para retirar. Conserva fecha y autor y participa en la caja continua.';