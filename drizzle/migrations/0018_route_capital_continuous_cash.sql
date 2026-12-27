CREATE TABLE public.aportes_capital (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 ruta_id uuid NOT NULL,
 monto numeric(14,2) NOT NULL CHECK (monto > 0),
 fecha date NOT NULL,
 creado_por uuid NOT NULL DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX aportes_capital_ruta_fecha_idx ON public.aportes_capital(ruta_id, fecha, created_at DESC);
CREATE INDEX aportes_capital_creado_por_idx ON public.aportes_capital(creado_por);
GRANT SELECT, INSERT ON public.aportes_capital TO authenticated;
GRANT ALL ON public.aportes_capital TO service_role;
ALTER TABLE public.aportes_capital ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Consultar capital autorizado" ON public.aportes_capital FOR SELECT TO authenticated USING (ruta_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')) OR ((select public.has_role((select auth.uid()), 'admin_ruta')) AND public.is_managed_by(ruta_id, (select auth.uid()))));
CREATE POLICY "Administradores aportan capital autorizado" ON public.aportes_capital FOR INSERT TO authenticated WITH CHECK (creado_por = (select auth.uid()) AND ((select public.has_role((select auth.uid()), 'admin')) OR ((select public.has_role((select auth.uid()), 'admin_ruta')) AND (ruta_id = (select auth.uid()) OR public.is_managed_by(ruta_id, (select auth.uid()))))) AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = ruta_id));
CREATE FUNCTION public.consultar_caja_ruta(_ruta_id uuid, _fecha date, _inicio timestamptz, _fin timestamptz) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 WITH capital AS (
 SELECT coalesce(sum(monto) FILTER (WHERE fecha < _fecha),0) anterior, coalesce(sum(monto) FILTER (WHERE fecha = _fecha),0) hoy FROM public.aportes_capital WHERE (_ruta_id IS NULL OR ruta_id = _ruta_id) AND fecha <= _fecha
 ), cobros AS (
 SELECT coalesce(sum(p.monto) FILTER (WHERE p.created_at < _inicio),0) anterior, coalesce(sum(p.monto) FILTER (WHERE p.created_at >= _inicio),0) hoy FROM public.pagos p JOIN public.prestamos l ON l.id=p.prestamo_id JOIN public.clientes c ON c.id=l.cliente_id WHERE (_ruta_id IS NULL OR c.created_by=_ruta_id) AND p.created_at < _fin
 ), desembolsos AS (
 SELECT coalesce(sum(l.monto) FILTER (WHERE l.fecha_inicio < _fecha),0) anterior, coalesce(sum(l.monto) FILTER (WHERE l.fecha_inicio = _fecha),0) hoy FROM public.prestamos l JOIN public.clientes c ON c.id=l.cliente_id WHERE (_ruta_id IS NULL OR c.created_by=_ruta_id) AND l.fecha_inicio <= _fecha
 ) SELECT jsonb_build_object('capitalHoy', capital.hoy, 'abonosHoy', cobros.hoy, 'desembolsosHoy', desembolsos.hoy, 'cajaAnterior',capital.anterior+cobros.anterior-desembolsos.anterior,'cajaActual', capital.anterior+capital.hoy+cobros.anterior+cobros.hoy-desembolsos.anterior-desembolsos.hoy) FROM capital,cobros,desembolsos;
$$;
REVOKE EXECUTE ON FUNCTION public.consultar_caja_ruta(uuid,date,timestamptz,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consultar_caja_ruta(uuid,date,timestamptz,timestamptz) TO authenticated,service_role;