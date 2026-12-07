alter table public.orders
  add column if not exists design_photo text
  check (design_photo is null or char_length(design_photo) <= 320000);
