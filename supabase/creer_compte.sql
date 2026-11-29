-- =====================================================================
-- Crée directement le compte de connexion (sans passer par « S'inscrire »)
-- À coller dans : Supabase > SQL Editor > New query > Run
-- Sans danger si exécuté deux fois : si le compte existe déjà, rien n'est modifié.
-- =====================================================================

create extension if not exists pgcrypto;

do $$
declare
  v_email    text := 'diopmabine@gmail.com';
  v_password text := 'kyngcosmetique';
  v_id       uuid := gen_random_uuid();
begin
  if exists (select 1 from auth.users where email = v_email) then
    raise notice 'Le compte % existe déjà : aucune modification.', v_email;
    return;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(v_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now()
  );

  raise notice 'Compte % créé. Vous pouvez vous connecter.', v_email;
end $$;