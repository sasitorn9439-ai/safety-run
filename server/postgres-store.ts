import postgres from 'postgres';
import { FIRST_SEASON_START, SEASON_PRIZES, type SeasonWindow } from '../shared/seasons.js';
import { WEEKLY_MISSIONS, type MissionProgress } from '../shared/missions.js';
import type { BoardEntry, Store } from './store.js';

export function createPostgresStore(url: string): Store {
  const sql = postgres(url, { ssl: 'require', prepare: false, max: 1, idle_timeout: 5, connect_timeout: 10 });

  // best run per employee, hidden players excluded; ties go to whoever reached that score first
  const courseFilter = (day?: string) => day ? sql`course_day = ${day}` : sql`course_day is null`;
  const ranked = (season: SeasonWindow | null, courseDay?: string) => sql`
    select b.*, row_number() over (order by b.score desc, b.finished_at, b.id)::int as rank
    from (
    select distinct on (emp_id) emp_id, score, finished_at, id
    from safety_run_runs r where score is not null and game_seed is not null and ${courseFilter(courseDay)}
      ${season ? sql`and finished_at >= ${season.start} and finished_at < ${season.end}` : sql``}
      and not exists (select 1 from safety_run_players p where p.emp_id = r.emp_id and p.hidden)
    order by emp_id, score desc, finished_at, id
    ) b`;

  // Every `alter table` takes an ACCESS EXCLUSIVE lock, even when it ends up skipping. Run on every cold start,
  // that lock queues behind any in-flight query and every request after it queues behind the lock.
  // A plain catalog read takes no lock, so the DDL only runs when the schema is actually behind.
  const migrated = (q: postgres.Sql | postgres.TransactionSql) => q`
    select exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_players') and attname = 'hidden' and not attisdropped)
       and exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_runs') and attname = 'game_seed' and not attisdropped)
       and exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_runs') and attname = 'loot' and not attisdropped)
       and exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_players') and attname = 'equipped' and not attisdropped)
       and to_regclass('safety_run_cosmetics') is not null
       and to_regclass('safety_run_box_grants') is not null
       and to_regclass('safety_run_settled_seasons') is not null
       and to_regclass('safety_run_announce_audio') is not null
       and exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_runs') and attname = 'dist' and not attisdropped)
       and exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_runs') and attname = 'mission_ppe_sets' and not attisdropped)
       and exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_runs') and attname = 'course_day' and not attisdropped)
       and exists (select 1 from pg_attribute where attrelid = to_regclass('safety_run_cosmetics') and attname = 'dupe' and not attisdropped) as ok`
    .then(([r]) => !!r?.ok);

  let ready: Promise<void> | null = null;
  return {
    init() {
      ready ||= (async () => {
        if (await migrated(sql)) return;
        await sql.begin(async tx => {
          // fail fast instead of freezing the table for everyone; the next request retries
          await tx`set local lock_timeout = '5s'`;
          // one instance migrates, the rest wait here and then see it done (xact-scoped: safe behind a pooler)
          await tx`select pg_advisory_xact_lock(hashtext('safety_run_migrate'))`;
          if (await migrated(tx)) return;
          // one row per run; (emp_id, run_no) unique + run_no limit = hard cap on plays per employee
          await tx`create table if not exists safety_run_runs (
            id bigserial primary key,
            emp_id text not null,
            run_no smallint not null check (run_no >= 1),
            name text not null,
            token_hash text not null,
            started_at timestamptz not null default now(),
            score integer,
            secs integer,
            capped boolean not null default false,
            finished_at timestamptz,
            ua text,
            unique (emp_id, run_no))`;
          await tx`alter table safety_run_runs add column if not exists game_seed bigint`;
          await tx`alter table safety_run_runs add column if not exists course_day text`;
          await tx`create index if not exists safety_run_runs_course_day on safety_run_runs (course_day) where course_day is not null`;
          await tx`alter table safety_run_runs drop constraint if exists safety_run_runs_run_no_check`;
          // one avatar per employee, never reused: the sequence hands out each number once
          await tx`create sequence if not exists safety_run_avatar_seq minvalue 0 start 0`;
          await tx`create table if not exists safety_run_players (
            emp_id text primary key,
            avatar integer not null unique default nextval('safety_run_avatar_seq'),
            created_at timestamptz not null default now())`;
          // admin can hide a player's scores from the leaderboard without deleting anything
          await tx`alter table safety_run_players add column if not exists hidden boolean not null default false`;
          // loot boxes are counted from verified replays only, so the only way to earn one is to pick it up on a run
          await tx`alter table safety_run_runs add column if not exists loot smallint not null default 0`;
          // metres run, from the verified replay (null for runs finished before it was recorded)
          await tx`alter table safety_run_runs add column if not exists dist integer`;
          await tx`alter table safety_run_runs add column if not exists mission_ppe_sets integer not null default 0`;
          await tx`alter table safety_run_runs add column if not exists mission_near_misses integer not null default 0`;
          await tx`alter table safety_run_players add column if not exists equipped jsonb not null default '{}'::jsonb`;
          // one row per opened box: (emp_id, box_no) unique stops two devices opening the same box. A box can repeat an item
          // the player has (dupe); every 5 duplicates make a free box.
          await tx`create table if not exists safety_run_cosmetics (
            emp_id text not null,
            box_no integer not null check (box_no >= 1),
            item text not null,
            opened_at timestamptz not null default now(),
            primary key (emp_id, box_no))`;
          // tables made before duplicates existed allowed each item once
          await tx`alter table safety_run_cosmetics drop constraint if exists safety_run_cosmetics_emp_id_item_key`;
          await tx`alter table safety_run_cosmetics add column if not exists dupe boolean not null default false`;
          await tx`alter table safety_run_cosmetics enable row level security`;
          // boxes an admin handed out, one row per player per grant, so every grant can be traced
          await tx`create table if not exists safety_run_box_grants (
            id bigserial primary key,
            emp_id text not null,
            n smallint not null check (n >= 1),
            granted_at timestamptz not null default now())`;
          await tx`create index if not exists safety_run_box_grants_emp on safety_run_box_grants (emp_id)`;
          await tx`alter table safety_run_box_grants enable row level security`;
          await tx`create table if not exists safety_run_settled_seasons (starts_at timestamptz primary key)`;
          await tx`alter table safety_run_settled_seasons enable row level security`;
          await tx`alter table safety_run_box_grants add column if not exists season_start timestamptz references safety_run_settled_seasons (starts_at)`;
          await tx`alter table safety_run_box_grants add column if not exists mission_week timestamptz`;
          await tx`alter table safety_run_box_grants add column if not exists mission_key text`;
          await tx`create unique index if not exists safety_run_box_grants_mission on safety_run_box_grants (emp_id, mission_week, mission_key) where mission_key is not null`;
          await tx`create index if not exists safety_run_runs_scored_at on safety_run_runs (finished_at) where score is not null and game_seed is not null`;
          // narration clips for /announce (mp3 bytes), keyed by a hash of voice + text
          await tx`create table if not exists safety_run_announce_audio (
            hash text primary key,
            data bytea not null,
            created_at timestamptz not null default now())`;
          await tx`alter table safety_run_announce_audio enable row level security`;
          // block the public anon/publishable keys; server connects as table owner
          await tx`alter table safety_run_runs enable row level security`;
          await tx`alter table safety_run_players enable row level security`;
          // players who started before avatars existed get theirs now
          await tx`insert into safety_run_players (emp_id) select distinct emp_id from safety_run_runs order by emp_id on conflict (emp_id) do nothing`;
        });
      })().catch(e => { ready = null; throw e; });
      return ready;
    },

    async known(id) {
      const [r] = await sql`select exists (select 1 from safety_run_players where emp_id = ${id})
        or exists (select 1 from safety_run_runs where emp_id = ${id}) as known`;
      return !!r?.known;
    },
    async avatarOf(id) {
      const [have] = await sql`select avatar from safety_run_players where emp_id = ${id}`;
      if (have) return have.avatar as number;
      await sql`insert into safety_run_players (emp_id) values (${id}) on conflict (emp_id) do nothing`;
      const [p] = await sql`select avatar from safety_run_players where emp_id = ${id}`;
      return p!.avatar as number;
    },

    async usage(id, courseDay) {
      const [s] = await sql`select count(*)::int as used, max(score) filter (where game_seed is not null) as best from safety_run_runs where emp_id = ${id} and ${courseFilter(courseDay)}`;
      return { used: s!.used, best: s!.best };
    },
    async nextRunNo(id) {
      const [r] = await sql<{ next: number }[]>`select coalesce(max(run_no), 0)::int + 1 as next from safety_run_runs where emp_id = ${id}`;
      return r.next;
    },

    async createRun(r) {
      const rows = await sql`insert into safety_run_runs (emp_id, run_no, name, token_hash, ua, game_seed, course_day)
        values (${r.id}, ${r.runNo}, ${r.name}, ${r.tokenHash}, ${r.ua}, ${r.seed}, ${r.courseDay ?? null})
        on conflict (emp_id, run_no) do nothing returning id`;
      return rows.length ? Number(rows[0]!.id) : null;
    },

    async getRun(runId, id) {
      const [p] = await sql`select token_hash, score, game_seed, course_day, extract(epoch from now() - started_at)::float as secs
        from safety_run_runs where id = ${runId} and emp_id = ${id}`;
      return p ? { tokenHash: p.token_hash, score: p.score, seed: p.game_seed == null ? null : Number(p.game_seed), secs: p.secs, courseDay: p.course_day } : null;
    },

    async finishRun(runId, f) {
      const [saved] = await sql`update safety_run_runs set score = ${f.score}, secs = ${f.secs}, loot = ${f.loot}, dist = ${f.dist}, finished_at = clock_timestamp(),
        mission_ppe_sets = ${f.missions?.ppeSets ?? 0}, mission_near_misses = ${f.missions?.nearMisses ?? 0}
        where id = ${runId} and score is null returning score`;
      return saved ? saved.score : null;
    },

    async runScore(runId) {
      const [existing] = await sql`select score from safety_run_runs where id = ${runId}`;
      return existing ? existing.score : undefined;
    },

    async leaderboard(id, season, courseDay) {
      const [board] = await sql<{ top: BoardEntry[]; total: number; rank: number; best: number | null }[]>`
        with ranked as (${ranked(season, courseDay)})
        select count(*)::int as total,
          coalesce(max(r.rank) filter (where r.emp_id = ${id}), 0) as rank,
          max(r.score) filter (where r.emp_id = ${id}) as best,
          coalesce((select jsonb_agg(jsonb_build_object(
            'empId', b.emp_id, 'score', b.score, 'avatar', p.avatar, 'look', coalesce(p.equipped, '{}'::jsonb)
          ) order by b.rank) from ranked b left join safety_run_players p using (emp_id) where b.rank <= 20), '[]'::jsonb) as top
        from ranked r`;
      return board!;
    },

    async lastSettledSeason() {
      const [row] = await sql<{ last: Date | null }[]>`select max(starts_at) as last from safety_run_settled_seasons`;
      return row.last;
    },

    async weeklyMissions(id, season) {
      const first = new Date(FIRST_SEASON_START);
      const { ppeSets, nearMisses } = WEEKLY_MISSIONS;
      const [progress] = await sql<MissionProgress[]>`with weeks as (
        select date_bin('7 days', finished_at, ${first}::timestamptz) as week,
          sum(mission_ppe_sets)::int as ppe_sets, sum(mission_near_misses)::int as near_misses
        from safety_run_runs where emp_id = ${id} and game_seed is not null and score is not null
          and finished_at >= ${first} and finished_at < ${season.end}
        group by 1
      ), rewards as (
        insert into safety_run_box_grants (emp_id, n, mission_week, mission_key)
        select ${id}, mission.chests, weeks.week, mission.key
        from weeks cross join lateral (values
          ('ppeSets', ppe_sets, ${ppeSets.goal}::int, ${ppeSets.chests}::smallint),
          ('nearMisses', near_misses, ${nearMisses.goal}::int, ${nearMisses.chests}::smallint)
        ) mission(key, progress, goal, chests)
        where mission.progress >= mission.goal
        on conflict (emp_id, mission_week, mission_key) where mission_key is not null do nothing
      )
      select ppe_sets as "ppeSets", near_misses as "nearMisses" from weeks where week = ${season.start}`;
      return progress ?? { ppeSets: 0, nearMisses: 0 };
    },

    async settleSeason(season) {
      await sql.begin(async tx => {
        await tx`set local lock_timeout = '5s'`;
        // Wait for in-flight finishes before taking the ranking snapshot. Finishes waiting behind this lock get a fresh timestamp.
        await tx`lock table safety_run_runs in share mode`;
        await tx`with claimed as (
          insert into safety_run_settled_seasons (starts_at) values (${season.start})
          on conflict do nothing returning starts_at
        ), winners as (${ranked(season)})
        insert into safety_run_box_grants (emp_id, n, season_start)
        select w.emp_id, (${[...SEASON_PRIZES]}::smallint[])[w.rank], c.starts_at
        from claimed c cross join winners w where w.rank <= ${SEASON_PRIZES.length}`;
      });
    },

    async adminExport() {
      const rows = await sql`select r.emp_id as id, max(p.avatar) as avatar, count(*)::int as plays,
          max(score) filter (where game_seed is not null) as best, string_agg(case when score is null then '—' when game_seed is null then score::text || ' (legacy)' else score::text end, ' / ' order by run_no) as scores,
          min(started_at) as "startedAt", bool_or(capped) as flagged, coalesce(bool_or(p.hidden), false) as hidden,
          count(*) filter (where score is null)::int as unfinished
        from safety_run_runs r left join safety_run_players p using (emp_id) group by r.emp_id
        order by max(score) filter (where game_seed is not null) desc nulls last, min(started_at) asc`;
      return rows as never;
    },

    async getAudio(hash) {
      const [r] = await sql`select data from safety_run_announce_audio where hash = ${hash}`;
      return r ? Buffer.from(r.data) : null;
    },

    async putAudio(hash, data) {
      await sql`insert into safety_run_announce_audio (hash, data) values (${hash}, ${data}) on conflict (hash) do nothing`;
    },

    async hasAudio(hashes) {
      if (!hashes.length) return [];
      const rows = await sql`select hash from safety_run_announce_audio where hash = any(${hashes}::text[])`;
      return rows.map(r => r.hash as string);
    },

    async adminAnnounce(before) {
      const rows = await sql`select r.emp_id as id, p.avatar, coalesce(p.equipped, '{}'::jsonb) as look, coalesce(p.hidden, false) as hidden,
          count(*) filter (where r.score is not null)::int as plays,
          max(r.score) filter (where r.game_seed is not null) as best,
          (array_agg(r.finished_at order by r.score desc, r.finished_at asc) filter (where r.score is not null and r.game_seed is not null))[1] as "bestAt",
          coalesce(sum(r.dist) filter (where r.score is not null), 0)::float8 as dist,
          coalesce(sum(r.secs) filter (where r.score is not null), 0)::float8 as secs
        from safety_run_runs r left join safety_run_players p using (emp_id)
        where r.score is not null and r.finished_at < ${before}
        group by r.emp_id, p.avatar, p.equipped, p.hidden`;
      return rows as never;
    },

    async adminRuns() {
      const rows = await sql`select r.emp_id as id, p.avatar, r.run_no as "runNo", r.started_at as "startedAt",
          r.finished_at as "finishedAt", r.secs, r.score, r.game_seed is null as legacy, coalesce(p.hidden, false) as hidden
        from safety_run_runs r left join safety_run_players p using (emp_id)
        order by r.started_at desc, r.id desc`;
      return rows as never;
    },

    async adminPlayers() {
      const rows = await sql`select p.emp_id as id, p.avatar, p.hidden,
          count(r.id)::int as plays,
          max(r.score) filter (where r.game_seed is not null) as best,
          max(r.dist) as "maxDist",
          max(r.started_at) as "lastPlayed",
          coalesce(sum(r.loot), 0)::int as loot,
          (select coalesce(sum(g.n), 0)::int from safety_run_box_grants g where g.emp_id = p.emp_id) as granted,
          (select count(*)::int from safety_run_cosmetics c where c.emp_id = p.emp_id) as opened,
          (select (count(*) filter (where c.dupe) / 5)::int from safety_run_cosmetics c where c.emp_id = p.emp_id) as free
        from safety_run_players p left join safety_run_runs r using (emp_id)
        group by p.emp_id, p.avatar, p.hidden
        order by max(r.score) filter (where r.game_seed is not null) desc nulls last, p.emp_id`;
      return rows as never;
    },

    async adminHide(id, hidden) {
      const r = await sql`update safety_run_players set hidden = ${hidden} where emp_id = ${id} returning emp_id`;
      return r.length;
    },

    async wardrobe(id) {
      // sequential on purpose: one pooled connection, no pipelining
      const [e] = await sql`select (select coalesce(sum(loot), 0) from safety_run_runs where emp_id = ${id} and score is not null)
        + (select coalesce(sum(n), 0) from safety_run_box_grants where emp_id = ${id}) as earned,
        (select count(*) from safety_run_runs where emp_id = ${id} and score is not null) as runs`;
      const opened = await sql`select item, dupe from safety_run_cosmetics where emp_id = ${id} order by box_no`;
      const [p] = await sql`select equipped from safety_run_players where emp_id = ${id}`;
      return { earned: Number(e!.earned), runs: Number(e!.runs), opened: opened.map(r => ({ item: r.item as string, dupe: !!r.dupe })), equipped: (p?.equipped ?? {}) as Record<string, string> };
    },

    async addCosmetic(id, boxNo, item, dupe) {
      const r = await sql`insert into safety_run_cosmetics (emp_id, box_no, item, dupe) values (${id}, ${boxNo}, ${item}, ${dupe})
        on conflict do nothing returning box_no`;
      return r.length > 0;
    },

    async grantBoxes(ids, n) {
      if (ids === 'all') {
        const r = await sql`insert into safety_run_box_grants (emp_id, n) select emp_id, ${n} from safety_run_players returning emp_id`;
        return { granted: r.length, unknown: [] };
      }
      const known = await sql`select emp_id from safety_run_players where emp_id = any(${ids}::text[])`;
      await sql`insert into safety_run_box_grants (emp_id, n) select unnest(${ids}::text[]), ${n}`;
      const seen = new Set(known.map(r => r.emp_id as string));
      return { granted: ids.length, unknown: ids.filter(id => !seen.has(id)) };
    },

    async setEquipped(id, equipped) {
      await sql`insert into safety_run_players (emp_id, equipped) values (${id}, ${sql.json(equipped)})
        on conflict (emp_id) do update set equipped = excluded.equipped`;
    },
  };
}
