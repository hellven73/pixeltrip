create table if not exists public.pixeltrip_trips (
 owner uuid not null references auth.users(id) on delete cascade,
 id text not null check (length(id) between 1 and 200),
 data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=500000 and data->>'id'=id),
 updated_at timestamptz not null default now(),
 primary key(owner,id)
);
alter table public.pixeltrip_trips enable row level security;
revoke all on public.pixeltrip_trips from anon;
grant select,insert,update,delete on public.pixeltrip_trips to authenticated;
create policy pixeltrip_read_own on public.pixeltrip_trips for select to authenticated using ((select auth.uid())=owner and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false);
create policy pixeltrip_insert_own on public.pixeltrip_trips for insert to authenticated with check ((select auth.uid())=owner and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false);
create policy pixeltrip_update_own on public.pixeltrip_trips for update to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false);
create policy pixeltrip_delete_own on public.pixeltrip_trips for delete to authenticated using ((select auth.uid())=owner and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false);
