begin;
revoke execute on function public.submit_seed_context_phase2(uuid,jsonb) from public, anon;
revoke execute on function public.submit_seed_context_phase2(uuid,jsonb,jsonb) from public, anon;
revoke execute on function public.extract_key_people_phase3(uuid,uuid) from public, anon;
revoke execute on function public.mutate_key_people_phase3(uuid,uuid,jsonb) from public, anon;
revoke execute on function public.generate_agent_snapshot_phase3(uuid,uuid,boolean) from public, anon;
revoke execute on function public.generate_relation_graph_phase3(uuid,uuid) from public, anon;
revoke execute on function public.lock_relation_graph_phase3(uuid,uuid) from public, anon;
commit;
