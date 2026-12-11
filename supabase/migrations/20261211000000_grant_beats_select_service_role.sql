-- The Stripe webhook writes purchases with the service role and reads
-- beats(name) back in the same query. beats only granted SELECT to anon and
-- authenticated, so the insert failed with "permission denied for table beats".
grant select on public.beats to service_role;
