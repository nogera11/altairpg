CREATE TABLE public.cobrador_permisos (
  user_id uuid PRIMARY KEY,
  crear_prestamos boolean NOT NULL DEFAULT true,
  registrar_abonos boolean NOT NULL DEFAULT true,
  anular_registros boolean NOT NULL DEFAULT true,
  ver_reportes boolean NOT NULL DEFAULT true,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.cobrador_permisos TO authenticated;
GRANT ALL ON public.cobrador_permisos TO service_role;

ALTER TABLE public.cobrador_permisos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cobrador y administrador de ruta consultan permisos"
ON public.cobrador_permisos
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR (
    public.has_role(auth.uid(), 'admin_ruta'::public.app_role)
    AND public.is_managed_by(user_id, auth.uid())
  )
);

CREATE POLICY "Administrador de ruta otorga permisos a sus cobradores"
ON public.cobrador_permisos
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin_ruta'::public.app_role)
  AND public.is_managed_by(user_id, auth.uid())
);

CREATE POLICY "Administrador de ruta actualiza permisos de sus cobradores"
ON public.cobrador_permisos
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin_ruta'::public.app_role)
  AND public.is_managed_by(user_id, auth.uid())
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin_ruta'::public.app_role)
  AND public.is_managed_by(user_id, auth.uid())
);

CREATE OR REPLACE FUNCTION public.has_worker_permission(_user_id uuid, _permission text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  permissions public.cobrador_permisos%ROWTYPE;
BEGIN
  IF _user_id IS NULL OR _permission IS NULL THEN
    RETURN false;
  END IF;
  IF public.has_role(_user_id, 'admin'::public.app_role)
    OR public.has_role(_user_id, 'admin_ruta'::public.app_role) THEN
    RETURN true;
  END IF;
  IF NOT public.has_role(_user_id, 'cobrador'::public.app_role) THEN
    RETURN false;
  END IF;

  SELECT * INTO permissions FROM public.cobrador_permisos WHERE user_id = _user_id;
  IF NOT FOUND THEN
    RETURN true;
  END IF;

  RETURN CASE _permission
    WHEN 'crear_prestamos' THEN permissions.crear_prestamos
    WHEN 'registrar_abonos' THEN permissions.registrar_abonos
    WHEN 'anular_registros' THEN permissions.anular_registros
    WHEN 'ver_reportes' THEN permissions.ver_reportes
    ELSE false
  END;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.has_worker_permission(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_worker_permission(uuid, text) TO authenticated, service_role;

DROP POLICY IF EXISTS "Crear propios clientes" ON public.clientes;
CREATE POLICY "Crear propios clientes"
ON public.clientes
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff(auth.uid())
  AND created_by = auth.uid()
  AND public.has_worker_permission(auth.uid(), 'crear_prestamos')
);

DROP POLICY IF EXISTS "Crear prestamos de propios clientes" ON public.prestamos;
CREATE POLICY "Crear prestamos de propios clientes"
ON public.prestamos
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff(auth.uid())
  AND created_by = auth.uid()
  AND public.has_worker_permission(auth.uid(), 'crear_prestamos')
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1 FROM public.clientes c
      WHERE c.id = prestamos.cliente_id AND c.created_by = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "Registrar pagos de propios clientes" ON public.pagos;
CREATE POLICY "Registrar pagos de propios clientes"
ON public.pagos
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff(auth.uid())
  AND cobrador_id = auth.uid()
  AND public.has_worker_permission(auth.uid(), 'registrar_abonos')
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1
      FROM public.prestamos p
      JOIN public.clientes c ON c.id = p.cliente_id
      WHERE p.id = pagos.prestamo_id AND c.created_by = auth.uid()
    )
  )
);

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
 is_worker boolean;
BEGIN
 IF actor IS NULL OR NOT (public.has_role(actor,'admin') OR public.has_role(actor,'admin_ruta') OR public.has_role(actor,'cobrador')) THEN RAISE EXCEPTION 'No tienes permiso para anular registros.' USING ERRCODE='42501'; END IF;
 is_worker := public.has_role(actor,'cobrador') AND NOT (public.has_role(actor,'admin') OR public.has_role(actor,'admin_ruta'));
 IF is_worker AND NOT public.has_worker_permission(actor, 'anular_registros') THEN RAISE EXCEPTION 'Tu administrador de ruta retiró el permiso para anular registros.' USING ERRCODE='42501'; END IF;
 IF _tipo NOT IN ('abono','prestamo') OR _tipo IS NULL OR _registro_id IS NULL THEN RAISE EXCEPTION 'Registro inválido.'; END IF;
 IF _motivo IS NULL OR char_length(btrim(_motivo)) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Escribe un motivo de entre 3 y 500 caracteres.'; END IF;
 IF _tipo='abono' THEN SELECT prestamo_id INTO loan_id FROM public.pagos WHERE id=_registro_id; ELSE loan_id := _registro_id; END IF;
 SELECT * INTO loan FROM public.prestamos WHERE id=loan_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'El registro ya fue anulado o no existe.'; END IF;
 SELECT * INTO client FROM public.clientes WHERE id=loan.cliente_id FOR UPDATE;
 IF NOT FOUND OR NOT COALESCE((public.has_role(actor,'admin') OR (public.has_role(actor,'admin_ruta') AND (client.created_by=actor OR public.is_managed_by(client.created_by,actor))) OR (is_worker AND client.created_by=actor)),false) THEN RAISE EXCEPTION 'No tienes permiso para anular este registro.' USING ERRCODE='42501'; END IF;
 IF _tipo='abono' THEN
  SELECT * INTO payment FROM public.pagos WHERE id=_registro_id AND prestamo_id=loan.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'El abono ya fue anulado o no existe.'; END IF;
  IF is_worker AND payment.cobrador_id IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Solo puedes anular abonos registrados por ti.' USING ERRCODE='42501'; END IF;
  snapshot := jsonb_build_object('abono',to_jsonb(payment),'prestamo',to_jsonb(loan));
  amount := payment.monto;
 ELSE
  IF is_worker AND loan.created_by IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Solo puedes anular préstamos creados por ti.' USING ERRCODE='42501'; END IF;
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