-- Backups (1.1) need a real account: anonymous sessions (MVP) cannot read/write the bucket.
do $$
declare p record;
  cond text := 'bucket_id = ''backups'' and (storage.foldername(name))[1] = auth.uid()::text and coalesce((auth.jwt()->>''is_anonymous'')::boolean, false) = false';
begin
  for p in select policyname, cmd from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'own backup%' loop
    if p.cmd = 'INSERT' then
      execute format('alter policy %I on storage.objects with check (%s)', p.policyname, cond);
    elsif p.cmd = 'UPDATE' then
      execute format('alter policy %I on storage.objects using (%s) with check (%s)', p.policyname, cond, cond);
    else
      execute format('alter policy %I on storage.objects using (%s)', p.policyname, cond);
    end if;
  end loop;
end $$;
