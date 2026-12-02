ALTER POLICY "QR inserts requests for scanned equipment" ON public.maintenance_requests WITH CHECK (
 equipment_id::text = public.qr_header('x-qr-equipment')
 AND status = 'open' AND resolved_at IS NULL
 AND length(btrim(description)) > 0 AND length(btrim(operator_name)) > 0
 AND EXISTS (SELECT 1 FROM public.equipments e WHERE e.id = maintenance_requests.equipment_id AND e.tenant_id = maintenance_requests.tenant_id)
);