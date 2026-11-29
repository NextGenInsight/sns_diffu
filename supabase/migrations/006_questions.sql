set search_path to app_private;
insert into questions values('newplace'),('gathering'),('idea'),('weekend'),('learning'),('news');
insert into question_options select q.id,o.id from questions q cross join (values('a'),('b')) o(id) on conflict do nothing;
create index question_shares_by_owner on question_share_links(owner,expires);
reset search_path;
