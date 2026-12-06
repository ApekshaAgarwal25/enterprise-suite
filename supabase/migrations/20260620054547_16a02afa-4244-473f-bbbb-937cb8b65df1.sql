
CREATE POLICY "Auth read employee-files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'employee-files');
CREATE POLICY "HR write employee-files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'employee-files' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')));
CREATE POLICY "HR update employee-files" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'employee-files' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')));
CREATE POLICY "HR delete employee-files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'employee-files' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr')));
