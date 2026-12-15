-- Preserve each player's existing total as a whole-coin balance.
alter table private.player_scores rename to player_balances;
alter table private.player_balances rename column points to coins;
alter table private.player_balances rename constraint player_scores_pkey to player_balances_pkey;
alter table private.player_balances rename constraint player_scores_telegram_id_role_fkey
  to player_balances_telegram_id_role_fkey;

-- PostgreSQL requires recreating the function to rename the output column.
drop function public.get_standings();

create function public.get_standings()
returns table (player text, coins integer)
language sql
stable
security definer
set search_path = ''
as $$
  with players as (
    select w.telegram_id, row_number() over (order by w.telegram_id) as number
    from private.telegram_whitelist w
    where w.role = 'player' and public.has_tournament_access()
  )
  select coalesce(
           nullif(trim(profile.data ->> 'full_name'), ''),
           nullif(trim(profile.data ->> 'name'), ''),
           nullif(trim(profile.data ->> 'preferred_username'), ''),
           'Игрок ' || p.number
         ) as player,
         coalesce(b.coins, 0) as coins
  from players p
  left join private.player_balances b using (telegram_id)
  left join lateral (
    select i.identity_data as data
    from auth.identities i
    where i.provider = 'custom:telegram'
      and i.identity_data #>> '{custom_claims,id}' = p.telegram_id::text
    order by i.last_sign_in_at desc nulls last, i.id
    limit 1
  ) profile on true
  order by coins desc, player, p.telegram_id;
$$;

revoke all on function public.get_standings() from public, anon, authenticated;
grant execute on function public.get_standings() to authenticated;
