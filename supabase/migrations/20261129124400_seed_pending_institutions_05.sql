insert into public.institution_verification_queue
(source_institution_code,official_name,common_name,institution_category,ownership,state_name,city_town,operational_status,reason_for_review,source,notes_conflicts)
values
('NG-DE-007','Nigerian Navy Engineering College, Sapele',null,'Military training institution (NBTE-listed)','Federal Government (military)','Delta','Sapele','Uncertain - review required','Armed-forces institution on NBTE monotechnic list; need decision whether it counts as a public tertiary institution for NAAS membership.','https://myschoolgist.com/news/monotechnics-in-nigeria/',null)
on conflict (source_institution_code) do nothing;