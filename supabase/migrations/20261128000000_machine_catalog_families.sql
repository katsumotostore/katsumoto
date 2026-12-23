ALTER TABLE public.machine_models ADD COLUMN IF NOT EXISTS family_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS managed_category_families_org_id_idx
  ON public.managed_category_families(organization_id, id);

ALTER TABLE public.machine_models
  ADD CONSTRAINT machine_models_family_org_fkey
  FOREIGN KEY (organization_id, family_id)
  REFERENCES public.managed_category_families(organization_id, id)
  ON DELETE SET NULL (family_id);

CREATE INDEX IF NOT EXISTS machine_models_family_id_idx ON public.machine_models(family_id);

UPDATE public.machine_models m
SET family_id = g.family_id
FROM public.managed_categories c
JOIN public.managed_category_groups g ON g.id = c.group_id
JOIN public.managed_category_families f ON f.id = g.family_id
WHERE m.category_id = c.id AND m.family_id IS NULL
  AND m.organization_id = c.organization_id
  AND m.organization_id = g.organization_id
  AND m.organization_id = f.organization_id;
