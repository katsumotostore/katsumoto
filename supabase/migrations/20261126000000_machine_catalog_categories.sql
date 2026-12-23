ALTER TABLE public.machine_models
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.managed_categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS machine_models_category_id_idx ON public.machine_models(category_id);

UPDATE public.machine_models m
SET category_id = matches.id
FROM (
  SELECT m2.id AS machine_id, (array_agg(c.id))[1] AS id
  FROM public.machine_models m2
  JOIN public.managed_categories c ON c.organization_id = m2.organization_id
    AND lower(btrim(c.name)) = lower(btrim(m2.category)) AND c.is_active
  WHERE m2.category_id IS NULL
  GROUP BY m2.id
  HAVING count(*) = 1
) matches
WHERE m.id = matches.machine_id;
