-- S0.5: experience is never guessed. When a listing states no years and its title gives no clear
-- level, experience_band, min_years and max_years are null ("Experience not stated").
-- max_years is also null for open-ended requirements ("5+ years").
alter table public.jobs
  alter column experience_band drop not null,
  alter column min_years drop not null,
  alter column min_years drop default,
  alter column max_years drop not null,
  alter column max_years drop default;

alter table public.jobs
  add constraint jobs_experience_band_check check (
    experience_band is null
    or experience_band in ('Intern / Fresher', '0–2 yrs', '2–5 yrs', '5–8 yrs', '8+ yrs')
  ),
  add constraint jobs_category_check check (
    category in ('software-cloud-security', 'ai-ml-data', 'product-design', 'marketing-sales-growth',
                 'consulting-ops-hr', 'finance-banking', 'other')
  );
