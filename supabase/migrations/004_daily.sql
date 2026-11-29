set search_path to app_private;
alter table daily_states add column motivation smallint check(motivation between 0 and 2);
alter table daily_states add column activity text check(activity in('resting','exploring','focused'));
reset search_path;
