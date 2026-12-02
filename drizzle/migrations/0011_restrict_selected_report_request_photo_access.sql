DROP POLICY "Authenticated can read report_settings" ON public.report_settings;
CREATE POLICY "Managers read report settings" ON public.report_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gestor'));

DROP POLICY "Public can insert maintenance_requests" ON public.maintenance_requests;
CREATE POLICY "QR inserts requests for scanned equipment" ON public.maintenance_requests FOR INSERT TO anon WITH CHECK (
 equipment_id::text = public.qr_header('x-qr-equipment')
 AND status = 'open' AND resolved_at IS NULL
 AND length(btrim(description)) > 0 AND length(btrim(operator_name)) > 0
 AND EXISTS (SELECT 1 FROM public.equipments e WHERE e.id = equipment_id AND e.tenant_id = tenant_id)
);

DROP POLICY "Authenticated can upload photos" ON storage.objects;
CREATE POLICY "Owners upload photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'photos' AND owner_id = (SELECT auth.uid()::text));