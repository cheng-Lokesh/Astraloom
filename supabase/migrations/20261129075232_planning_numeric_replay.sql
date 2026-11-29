-- Match JSON.stringify's shortest round-trip representation when rebuilding
-- numeric assumptions from the frozen budget. Keep the setting function-local.
alter function public.formal_run_bundle_matches_reservation_before_relationship(jsonb,jsonb,timestamptz,timestamptz,integer)
  set extra_float_digits = 3;
