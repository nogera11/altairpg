CREATE TABLE public.anulaciones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tipo text NOT NULL CHECK (tipo IN ('abono','prestamo')),
 registro_id uuid NOT NULL,
 cliente_nombre text NOT NULL,
 propietario_id uuid,
 monto numeric NOT NULL,
 motivo text NOT NULL CHECK (char_length(btrim(motivo)) BETWEEN 3 AND 500),
 anulado_por uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 original jsonb NOT NULL,
 UNIQUE(tipo, registro_id)
);
GRANT SELECT ON public.anulaciones TO authenticated;
GRANT ALL ON public.anulaciones TO service_role;
ALTER TABLE public.anulaciones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administradores ven anulaciones de su equipo" ON public.anulaciones FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR (public.has_role(auth.uid(), 'admin_ruta') AND (propietario_id = auth.uid() OR public.is_managed_by(propietario_id, auth.uid()))));
CREATE OR REPLACE FUNCTION public.anular_registro(_tipo text, _registro_id uuid, _motivo text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 actor uuid := auth.uid();
 loan public.prestamos%ROWTYPE;
 payment public.pagos%ROWTYPE;
 client public.clientes%ROWTYPE;
 snapshot jsonb;
 amount numeric;
 audit_id uuid;
 loan_id uuid;
BEGIN
 IF actor IS NULL OR NOT (public.has_role(actor,'admin') OR public.has_role(actor,'admin_ruta')) THEN RAISE EXCEPTION 'No tienes permiso para anular registros.' USING ERRCODE='42501'; END IF;
 IF _tipo NOT IN ('abono','prestamo') OR _tipo IS NULL OR _registro_id IS NULL THEN RAISE EXCEPTION 'Registro inválido.'; END IF;
 IF _motivo IS NULL OR char_length(btrim(_motivo)) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Escribe un motivo de entre 3 y 500 caracteres.'; END IF;
 IF _tipo='abono' THEN SELECT prestamo_id INTO loan_id FROM public.pagos WHERE id=_registro_id; ELSE loan_id := _registro_id; END IF;
 SELECT * INTO loan FROM public.prestamos WHERE id=loan_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'El registro ya fue anulado o no existe.'; END IF;
 SELECT * INTO client FROM public.clientes WHERE id=loan.cliente_id FOR UPDATE;
 IF NOT FOUND OR NOT (public.has_role(actor,'admin') OR (public.has_role(actor,'admin_ruta') AND (client.created_by=actor OR public.is_managed_by(client.created_by,actor)))) THEN RAISE EXCEPTION 'No tienes permiso para anular este registro.' USING ERRCODE='42501'; END IF;
 IF _tipo='abono' THEN
  SELECT * INTO payment FROM public.pagos WHERE id=_registro_id AND prestamo_id=loan.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'El abono ya fue anulado o no existe.'; END IF;
  snapshot := jsonb_build_object('abono',to_jsonb(payment),'prestamo',to_jsonb(loan));
  amount := payment.monto;
 ELSE
  snapshot := jsonb_build_object('prestamo',to_jsonb(loan),'abonos',COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.created_at) FROM public.pagos p WHERE p.prestamo_id=loan.id),'[]'::jsonb));
  amount := loan.monto;
 END IF;
 INSERT INTO public.anulaciones(tipo,registro_id,cliente_nombre,propietario_id,monto,motivo,anulado_por,original) VALUES (_tipo,_registro_id,client.nombre,client.created_by,amount,btrim(_motivo),actor,snapshot) RETURNING id INTO audit_id;
 IF _tipo='abono' THEN DELETE FROM public.pagos WHERE id=_registro_id; ELSE DELETE FROM public.prestamos WHERE id=_registro_id; END IF;
 RETURN audit_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.anular_registro(text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.anular_registro(text,uuid,text) TO authenticated;
CREATE INDEX anulaciones_created_at_idx ON public.anulaciones(created_at DESC);