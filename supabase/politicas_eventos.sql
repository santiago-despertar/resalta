-- The site writes its own analytics from the browser, so anyone can insert events. Only the names the site uses are
-- accepted, and leads from the browser can only be plain sign-ups: ratings and their scores are written by the server.
drop policy if exists "anyone logs events" on public.eventos;
create policy "anyone logs events" on public.eventos for insert to anon, authenticated with check (
  (user_id is null or user_id = (select auth.uid()))
  and nombre in ('page_view','sign_up','login','google_clic','generate_lead','begin_checkout','purchase','calificacion_resultado','herramienta_resultado','onboarding_paso','onboarding_pregunta','onboarding_completo','foto_error','mejorar_plan','vista_previa','vista_previa_analisis','vista_previa_plan','vista_previa_simular','vista_previa_chat','afiliado_alta','afiliado_registro','chat_voto')
  and ts > now() - interval '1 hour' and ts < now() + interval '5 minutes');
drop policy if exists "anyone can leave their email" on public.leads;
create policy "anyone can leave their email" on public.leads for insert to anon, authenticated with check (
  source in ('registro','onboarding','afiliado') and score is null and metrics is null and enviado_at is null
  and char_length(email) <= 200);
