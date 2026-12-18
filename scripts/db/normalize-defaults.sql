-- drizzle-kit cannot introspect jsonb defaults written as expressions
-- (jsonb_build_object(...)). Replace each with the equivalent literal value.
do $$
declare
  r record;
  v jsonb;
begin
  for r in
    select table_name, column_name, column_default
    from information_schema.columns
    where table_schema = 'public'
      and data_type = 'jsonb'
      and column_default is not null
      and column_default !~ '^''.*''::jsonb$'
  loop
    execute format('select (%s)::jsonb', r.column_default) into v;
    execute format('alter table public.%I alter column %I set default %L::jsonb', r.table_name, r.column_name, v::text);
    raise notice 'normalized %.%', r.table_name, r.column_name;
  end loop;
end $$;
