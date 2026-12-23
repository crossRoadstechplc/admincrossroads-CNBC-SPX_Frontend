-- LOCAL DEVELOPMENT ONLY. Loaded by `supabase start` and `supabase db reset`; never run it on a hosted project.
-- Local sign-ins (they work nowhere else):
--   admin:  admin@local.test   / local-admin-only
--   member: member@local.test  / local-member-only

do $$
declare
  person record;
begin
  for person in
    select * from (values
      ('00000000-0000-4000-8000-000000000001'::uuid, 'admin@local.test', 'local-admin-only', 'Local Admin'),
      ('00000000-0000-4000-8000-000000000002'::uuid, 'member@local.test', 'local-member-only', 'Local Member')
    ) as t (id, email, password, name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new)
    values (
      '00000000-0000-0000-0000-000000000000', person.id, 'authenticated', 'authenticated', person.email,
      extensions.crypt(person.password, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', jsonb_build_object('display_name', person.name), now(), now(),
      '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), person.id, person.id::text, 'email',
      jsonb_build_object('sub', person.id::text, 'email', person.email, 'email_verified', true), now(), now(), now());
  end loop;
end $$;

update public.profiles set is_admin = true where id = '00000000-0000-4000-8000-000000000001';

-- Videos from https://www.youtube.com/@CNBCAfrica-SPX with their YouTube titles, descriptions and dates.
-- Safe to run again: a video that is already in the database, whoever added it, is left as it is.
insert into public.content (id, title, synopsis, transcript, source, youtube_id, visibility, created_at, published_at)
select v.id::uuid, v.title, v.synopsis, 'Transcript to be added.', 'youtube', v.youtube_id, 'public', v.published::timestamptz, v.published::timestamptz
from (values
  ('00000000-0000-4000-8000-000000000201', 'oEowkNwGiLY', '2026-09-24T06:28:35-07:00', 'AFCAFT Transitions From Negotiations to Full Implementation',
   'AFCAFT Transitions From Negotiations to Full Implementation'),
  ('00000000-0000-4000-8000-000000000202', 'Z46NgnkfNXs', '2026-09-24T06:39:52-07:00', 'Geopolitical Tension in the Middle East Drive African Energy Independence',
   'Geopolitical Tension in the Middle East Drive African Energy Independence'),
  ('00000000-0000-4000-8000-000000000203', '2R68Kkhsy3o', '2026-09-30T00:58:25-07:00', 'Ethiopia Central bank Tightens Microfinance Deposit Rules',
   E'Ethiopia Central bank Tightens\nMicrofinance Deposit Rules'),
  ('00000000-0000-4000-8000-000000000204', 'oaPvd5VK5U8', '2026-10-07T01:38:42-07:00', 'Ethiopia Secures $13 Billion in Investment Deals Across Key Sectors',
   'Ethiopia Secures $13 Billion in Investment Deals Across Key Sectors'),
  ('00000000-0000-4000-8000-000000000205', 'pAEtO9gHGrI', '2026-10-07T02:01:43-07:00', 'Ethiopia Holds Interest Rates as Inflation Slows to 9.7%',
   'Ethiopia Holds Interest Rates as Inflation Slows to 9.7%'),
  ('00000000-0000-4000-8000-000000000206', 'VRgymFB7Io0', '2026-10-07T23:51:13-07:00', 'Ethiopia To Host East Africa''s Largest Fertilizer Plant',
   'Ethiopia To Host East Africa''s Largest Fertilizer Plant'),
  ('00000000-0000-4000-8000-000000000207', 'pbJytbT_ByA', '2026-10-08T00:06:06-07:00', 'Ethiopia Exports Up 65% Year-on-Year',
   'Ethiopia Exports Up 65% Year-on-Year'),
  ('00000000-0000-4000-8000-000000000208', 'mfbb8UTy6S4', '2026-10-08T00:20:10-07:00', 'Ethiopia Tracks Reforms To Boost AFCFTA Trade',
   'Ethiopia Tracks Reforms To Boost AFCFTA Trade'),
  ('00000000-0000-4000-8000-000000000209', 'xGSOv45pbJA', '2026-10-08T03:45:21-07:00', 'Ethiopia’s Capital Market: New Opportunities for Investors',
   'Ethiopia’s Capital Market: New Opportunities for Investors'),
  ('00000000-0000-4000-8000-000000000210', 'eEh71V_v3OA', '2026-10-09T05:51:54-07:00', 'Africa Credit Rating Agency Launches in Mauritius: What It Means',
   'Africa Credit Rating Agency Launches in Mauritius: What It Means'),
  ('00000000-0000-4000-8000-000000000211', 'LF66zds1pIQ', '2026-10-09T05:58:05-07:00', 'Gold and Coffee Drive East Africa’s $13 4B Export Target',
   'Gold and Coffee Drive East Africa’s $13 4B Export Target'),
  ('00000000-0000-4000-8000-000000000212', 'ufIHyQstKBA', '2026-10-12T06:47:04-07:00', 'Ethiopia Launches Its First $50 Million Gold Refinary',
   'Ethiopia Launches Its First $50 Million Gold Refinery'),
  ('00000000-0000-4000-8000-000000000213', 'k01bfBVpvxo', '2026-10-13T06:17:36-07:00', 'Ethiopia Targets 1 Trillion Birr In Agricultural Finance',
   'Ethiopia Targets 1 TRN Birr In Agricultural Finance'),
  ('00000000-0000-4000-8000-000000000214', 'EpV-c4BO9G8', '2026-10-23T05:21:30-07:00', 'Ethiopia Inter Bank Market Tops 4 Trillion Birr',
   'Ethiopia Inter Bank Market Tops 4 Trillion Birr'),
  ('00000000-0000-4000-8000-000000000215', '8rDsljMu8P0', '2026-10-27T05:51:48-07:00', 'Ethiopia''s Export Rises 25.8%',
   'Ethiopia''s Export Rises 25.8%'),
  ('00000000-0000-4000-8000-000000000216', '8skjYIAJR3Q', '2026-10-27T06:03:58-07:00', 'Ethiopia Attracts 1.43 Billion Dollars of FDI',
   'Ethiopia Attracts 1.43 Billion Dollars of FDI in the first quarter of 2026/27 budget year.'),
  ('00000000-0000-4000-8000-000000000217', 'bahj4HatmyM', '2026-11-03T05:53:46-08:00', 'NBE Holds Main Interest rates at 16%',
   'NBE Holds Main Interest rates at 16%'),
  ('00000000-0000-4000-8000-000000000218', 'xl9Xvv3XW-A', '2026-11-05T23:10:54-08:00', 'CNBC Africa Interview With Mickeal Addisu CEO of First Addis Investment Bank',
   'CNBC Africa Interview With Mickeal Addisu CEO of First Addis Investment Bank: About Birr floating'),
  ('00000000-0000-4000-8000-000000000219', 'WKMoTRzz6U4', '2026-11-05T23:15:51-08:00', 'CNBC Interview With Mickeal Addisu CEO of First Addis Investment Bank',
   'CNBC Africa Interview With Mickeal Addisu CEO of First Addis Investment Bank about The Ethiopian debt restructuring.'),
  ('00000000-0000-4000-8000-000000000220', '51Un0C2o1B0', '2026-11-09T02:59:37-08:00', 'Ethiopia''s Treasury Bill Yields Fall as Demand Strengthens',
   'CNBC Africa News: Ethiopia''s Treasury Bill Yields Fall as Demand Strengthens'),
  ('00000000-0000-4000-8000-000000000221', '620vOAxshwo', '2026-11-11T05:31:27-08:00', 'Ethiopia Seek $543MN World Bank Funding Shift',
   'Ethiopia Seek $543MN World Bank Funding Shift'),
  ('00000000-0000-4000-8000-000000000222', '8A8Qvl_Ws4Q', '2026-11-12T03:47:14-08:00', 'Ethiopian Airlines Expands West African Connectivity',
   'Ethiopian Airlines Expands West African Connectivity'),
  ('00000000-0000-4000-8000-000000000223', '_HumeUBj2Ls', '2026-11-13T03:55:48-08:00', 'Ethiopia''s GDP Revalued At $210 7BN',
   'Ethiopia''s GDP Revalued At $210 7BN'),
  ('00000000-0000-4000-8000-000000000224', '5GKJVyi1fm0', '2026-11-19T04:48:54-08:00', 'Ethiopia Capital Market Licenses for Two New Investment Banks',
   'Ethiopia Capital Market Licenses for Two New Investment Banks'),
  ('00000000-0000-4000-8000-000000000225', 'l9pQPh3QEeA', '2026-11-19T05:26:46-08:00', 'Ethiopia Coffee Exports Top $1.16BN In Four Months',
   'Ethiopia Coffee Exports Top $1.16BN In Four Months'),
  ('00000000-0000-4000-8000-000000000226', 'PEGC8d95gRI', '2026-12-15T04:00:53-08:00', 'Ethiopia Attracting Investment Into Emerging Capital Market',
   'Ethiopia Attracting Investment Into Emerging Capital Market'),
  ('00000000-0000-4000-8000-000000000227', 'M1wMyu4rDUM', '2026-12-15T04:20:12-08:00', 'Assessing The current State of Ethiopia''s Capital Market With CBE Investment Bank Vice President',
   E'Assessing The current State of Ethiopia''s Capital Market With CBE Investment Bank Vice President Haile Tiruneh\nTurning point, early days: Ethiopia now has a regulator, an active stock exchange, and early listings, though trading is thin and mostly retail buy-and-hold,.\n\nInstitutions lead first: Local pension funds, insurers, and collective investment schemes are needed to boost liquidity, enforce governance, and anchor the market before foreign investors follow,.\n\nLiquidity essentials: Stronger liquidity requires enough free float, market makers, more listings, and a daily government bond market.\n\nRules & new instruments: Foreign investors need clear written rules on capital/dividend repatriation and account setup, while the market needs bonds, funds, Islamic finance tools, and eventually REITs or infrastructure bonds,'),
  ('00000000-0000-4000-8000-000000000228', '_VptrJE6zXA', '2026-12-16T22:19:10-08:00', 'Ethiopian Investment Banks Preparing Firms for Public Listings',
   E'Ethiopian Investment Banks Preparing Firms for Public Listings featuring Haile Tiruneh, Vice President of Investment Banking at CBE Capital, on CNBC Africa\n\nKey Points\nAttracting Foreign Capital: Ethiopia aims to draw both domestic institutional investors and foreign capital by liberalizing the market and building a more open, market-friendly environment across sectors.\nMarket Opportunities: Ato Haile highlights dynamic opportunities across sectors and notes that Ethiopia has professionally managed state-owned enterprises opening up as part of market liberalization.\nFoundational Pillars: Sustaining capital market growth relies on a sound regulator to ensure a properly regulated free market and an active exchange that brings buyers and sellers together for listings like IPOs.\nEarly IPO Preparation: Investment banking work on IPOs typically starts 9 to 24 months ahead, focusing on strengthening boards and governance, transitioning to audited IFRS financials, and preparing companies to engage with public investors.\nMatching the Right Instrument: Not every company needs an IPO; alternatives include private capital raising, corporate bond issuance, or a phased approach tailored to the business.\nUnderwriting & Post-Listing Support: Backing deals with underwriting supported by a strong balance sheet such as CBE Capital''s connection to the Commercial Bank of Ethiopia helps give issuers confidence, while fair pricing and research coverage after listing help deals trade well and build a growing market pipeline.'),
  ('00000000-0000-4000-8000-000000000229', 'KhjgE8BJ2YI', '2026-12-18T03:58:50-08:00', 'IFC Commits $17 Million To Ethiopia''s First Private Fertilizer Plant',
   'IFC Commits $17 Million To Ethiopia''s First Private Fertilizer Plant'),
  ('00000000-0000-4000-8000-000000000230', 'mOqqJUZpqxY', '2026-12-18T04:05:26-08:00', 'Unlocking Private -Sector in Ethiopian Capital Market with Awash Investment Bank CEO Dr. Andualem',
   E'Unlocking Private-Sector Finance in Ethiopian Capital Market with Awash Investment Bank CEO Dr. Andualem Hailu\n\nKey Points\n\nRising Private-Sector Engagement via Reform: Private-sector participation in Ethiopia is growing on the back of five years of homegrown economic, policy, and structural reforms.\n\nCapital Markets as a Reform Milestone: Dr. Andualem Hailu characterizes the emergence of investment banks and the establishment of Ethiopia''s capital market as direct outcomes of those reforms \n\nMoving Beyond Conventional Bank Loans: Historically, conventional banking was effectively the only expansion financing route for corporates, whereas investment banking opens domestic and international alternatives.\n\nHow Investment Banks Prepare Businesses: Beyond capital raising, investment banks help companies identify suitable funding sources, strengthen governance and financial record-keeping, conduct valuations, advise, and match them with investors.\n\nSME Employment vs. Collateral Barriers: In Ethiopia, small and medium enterprises (SMEs) account for more than 80% of employment, yet most lack collateral to secure traditional bank loans .\n\nCollective Investment Schemes for SMEs & Startups: Investment banks acting as fund managers can pool capital through collective investment schemes to back SMEs, thematic initiatives, and startups through the capital market.')
) as v (id, youtube_id, published, title, synopsis)
where not exists (select 1 from public.content c where c.youtube_id = v.youtube_id)
on conflict (id) do nothing;
