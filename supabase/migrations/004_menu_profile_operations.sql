-- Run after 003. Product/recipe management and profile storage helpers.
create or replace function public.save_product_recipe(
  p_product_id bigint, p_name text, p_category_id bigint, p_price numeric,
  p_emoji text, p_image_path text, p_recipe jsonb
) returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_line jsonb;
begin
  if not public.is_manager() then raise exception 'Hanya owner atau manager yang dapat mengatur menu'; end if;
  if p_product_id is null then
    insert into public.products (name, category_id, selling_price, emoji, image_path, active)
    values (p_name, p_category_id, p_price, coalesce(p_emoji, '☕'), p_image_path, true) returning id into v_id;
  else
    update public.products set name=p_name, category_id=p_category_id, selling_price=p_price, emoji=coalesce(p_emoji, emoji), image_path=p_image_path where id=p_product_id returning id into v_id;
    delete from public.recipes where product_id=v_id;
  end if;
  for v_line in select * from jsonb_array_elements(p_recipe) loop
    insert into public.recipes (product_id, ingredient_id, quantity) values (v_id, (v_line->>'ingredient_id')::bigint, (v_line->>'quantity')::numeric);
  end loop;
  perform public.refresh_product_cogs(v_id);
  return v_id;
end; $$;
grant execute on function public.save_product_recipe(bigint,text,bigint,numeric,text,text,jsonb) to authenticated;
