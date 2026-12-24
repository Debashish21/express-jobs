-- S0.10: allow Kula as a company's hiring system.
alter table public.companies drop constraint companies_ats_system_check;
alter table public.companies add constraint companies_ats_system_check check (ats_system in (
  'greenhouse', 'lever', 'ashby', 'smartrecruiters', 'keka', 'zoho-recruit', 'careers-page', 'workday', 'darwinbox', 'kula'
));
