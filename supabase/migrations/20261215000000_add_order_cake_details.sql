alter table public.orders
  add column if not exists cake_size text check (char_length(cake_size) <= 80),
  add column if not exists flavor text check (char_length(flavor) <= 120);
