import React, { useState, useEffect, useMemo, useRef } from 'react';
import narutoLogo from './naruto-logo.jpg';
import {
  Dumbbell, Utensils, MessageSquare, TrendingDown, ShieldCheck, User,
  LogOut, Database, CheckCircle2, Circle, Flame, Trophy, Clock,
  Star, ArrowLeft, ArrowRight, Plus, Trash2, Copy, Download,
  Upload, CreditCard, FileText, Sparkles, RefreshCw, Send, X,
  Check, AlertCircle, HeartPulse, Activity, Moon, Ruler, Lock,
  PlayCircle, Image as ImageIcon, Settings, Users, Award, Bell, ShieldAlert, Zap, Sun
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, ReferenceLine
} from 'recharts';

// =========================================================================
// 1. SUPABASE CONFIG & COMPLETE SQL SCHEMA
// =========================================================================
const COACH_EMAIL = 'narutonon901@gmail.com';
const VODAFONE_CASH_NUMBER = '01021384738';

const DEFAULT_SUPABASE_CONFIG = {
  url: 'https://edbdblkfksotnmlbkuwi.supabase.co',
  anonKey: 'sb_publishable_R4gneNQHLlFPxu4SSkWN1A_5Ols83UT'
};

const NARUTO_LOGO_SRC = narutoLogo;

const SQL_SCHEMA = `-- NARUTO COACHING - Complete Idempotent Supabase Schema (Safe to re-run anytime)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'متدرب جديد',
  email text,
  role text not null default 'client',
  goal text default 'خسارة دهون وشد الجسم',
  current_weight numeric(5,1) default 70.0,
  target_weight numeric(5,1) default 62.0,
  created_at timestamptz default now()
);

-- إضافة الأعمدة الجديدة تلقائياً لو كان جدول profiles موجوداً من قبل
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists payment_status text not null default 'pending_payment';
alter table public.profiles add column if not exists package_name text;
alter table public.profiles add column if not exists package_price integer;
alter table public.profiles add column if not exists payment_method text default 'فودافون كاش';
alter table public.profiles add column if not exists payment_sender_number text;
alter table public.profiles add column if not exists payment_receipt_note text;
alter table public.profiles add column if not exists intake_form jsonb default '{}'::jsonb;

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  day_name text not null,
  title text not null,
  video_url text,
  sets_reps text,
  notes text,
  is_completed boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  weight_kg numeric(6,2) not null,
  sets_done integer not null default 1,
  reps_done text not null,
  equipment_note text,
  logged_at date not null default current_date,
  created_at timestamptz default now()
);

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  meal_type text not null,
  description text not null,
  calories integer default 0,
  protein integer default 0,
  is_completed boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  weight numeric(5,1) not null,
  logged_at date not null default current_date,
  note text,
  created_at timestamptz default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('client', 'coach')),
  sender_name text not null,
  category text not null default 'عام',
  related_item text,
  body text not null,
  created_at timestamptz default now()
);

create table if not exists public.transformations (
  id uuid primary key default gen_random_uuid(),
  client_label text not null,
  duration text not null,
  result_summary text not null,
  weight_before numeric(5,1),
  weight_after numeric(5,1),
  image_url text,
  created_at timestamptz default now()
);

create table if not exists public.coach_settings (
  id integer primary key default 1,
  coach_name text default 'كوتش عمار',
  vodafone_cash text default '01021384738',
  whatsapp_number text default '01021384738'
);

alter table public.coach_settings add column if not exists active_clients_count integer default 47;
alter table public.coach_settings add column if not exists transformations_count integer default 33;
alter table public.coach_settings add column if not exists commitment_rate text default '100%';

insert into public.coach_settings (id, coach_name, vodafone_cash, whatsapp_number, active_clients_count, transformations_count, commitment_rate)
values (1, 'كوتش عمار', '01021384738', '01021384738', 47, 33, '100%')
on conflict (id) do update set
  vodafone_cash = excluded.vodafone_cash,
  whatsapp_number = excluded.whatsapp_number;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  type text default 'payment',
  is_read boolean default false,
  created_at timestamptz default now()
);

create or replace function public.is_coach()
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'coach');
$$;

alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_logs enable row level security;
alter table public.meals enable row level security;
alter table public.weight_logs enable row level security;
alter table public.messages enable row level security;
alter table public.transformations enable row level security;
alter table public.coach_settings enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select using (auth.uid() = id or public.is_coach());
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles for update using (auth.uid() = id or public.is_coach());

drop policy if exists "workouts_select" on public.workouts;
create policy "workouts_select" on public.workouts for select using (auth.uid() = client_id or public.is_coach());
drop policy if exists "workouts_all_coach" on public.workouts;
create policy "workouts_all_coach" on public.workouts for all using (public.is_coach());
drop policy if exists "workouts_toggle_client" on public.workouts;
create policy "workouts_toggle_client" on public.workouts for update using (auth.uid() = client_id);

drop policy if exists "wlogs_all" on public.workout_logs;
create policy "wlogs_all" on public.workout_logs for all using (auth.uid() = client_id or public.is_coach());

drop policy if exists "meals_select" on public.meals;
create policy "meals_select" on public.meals for select using (auth.uid() = client_id or public.is_coach());
drop policy if exists "meals_all_coach" on public.meals;
create policy "meals_all_coach" on public.meals for all using (public.is_coach());
drop policy if exists "meals_toggle_client" on public.meals;
create policy "meals_toggle_client" on public.meals for update using (auth.uid() = client_id);

drop policy if exists "weight_all" on public.weight_logs;
create policy "weight_all" on public.weight_logs for all using (auth.uid() = client_id or public.is_coach());

drop policy if exists "messages_all" on public.messages;
create policy "messages_all" on public.messages for all using (auth.uid() = client_id or public.is_coach());

drop policy if exists "transformations_public_read" on public.transformations;
create policy "transformations_public_read" on public.transformations for select using (true);
drop policy if exists "transformations_coach_write" on public.transformations;
create policy "transformations_coach_write" on public.transformations for all using (public.is_coach());

drop policy if exists "settings_public_read" on public.coach_settings;
create policy "settings_public_read" on public.coach_settings for select using (true);
drop policy if exists "settings_coach_write" on public.coach_settings;
create policy "settings_coach_write" on public.coach_settings for all using (public.is_coach());

drop policy if exists "notifications_coach_read" on public.notifications;
create policy "notifications_coach_read" on public.notifications for select using (public.is_coach());
drop policy if exists "notifications_insert_any" on public.notifications;
create policy "notifications_insert_any" on public.notifications for insert with check (true);
drop policy if exists "notifications_coach_update" on public.notifications;
create policy "notifications_coach_update" on public.notifications for update using (public.is_coach());

-- إنشاء البروفايل تلقائياً عند التسجيل وترقية إيميل كوتش عمار مباشرة
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  is_ammar boolean := lower(new.email) = 'narutonon901@gmail.com';
begin
  insert into public.profiles (id, full_name, email, role, payment_status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', case when is_ammar then 'كوتش عمار' else 'متدرب جديد' end),
    new.email,
    case when is_ammar then 'coach' else 'client' end,
    case when is_ammar then 'approved' else 'pending_payment' end
  )
  on conflict (id) do update set
    role = case when is_ammar then 'coach' else public.profiles.role end,
    payment_status = case when is_ammar then 'approved' else public.profiles.payment_status end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

update public.profiles
set role = 'coach', payment_status = 'approved'
where lower(email) = 'narutonon901@gmail.com';

-- تفعيل البث اللحظي (Realtime) بشكل آمن بدون تكرار
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null;
end $$;`;

// =========================================================================
// 2. STATIC BRAND DATA FROM USER DESIGNS
// =========================================================================
const SYSTEM_FEATURES = [
  {
    id: 'diet',
    title: 'نظام غذائي مخصص',
    desc: 'نظام مخصص على هدفك وسعراتك مع بدائل للأكل عشان متزهقش.',
    icon: Utensils
  },
  {
    id: 'workout',
    title: 'برنامج تمرين مخصص',
    desc: 'برنامج مناسب لمستواك وهدفك مع شرح بالفيديو لكل تمرين.',
    icon: Dumbbell
  },
  {
    id: 'daily',
    title: 'متابعة يومية',
    desc: 'متابعة يومية معاك خطوة بخطوة، مش مجرد خطة وأسيبك تنفذها لوحدك.',
    icon: MessageSquare
  },
  {
    id: 'weekly',
    title: 'متابعة أسبوعية',
    desc: 'متابعة للوزن، المقاسات، الصور، والأداء لتقييم تقدمك كل أسبوع.',
    icon: TrendingDown
  },
  {
    id: 'adjust',
    title: 'تعديل مستمر',
    desc: 'تعديل النظام الغذائي والتمرين حسب نتائجك واحتياجاتك.',
    icon: RefreshCw
  },
  {
    id: 'support',
    title: 'دعم مباشر',
    desc: 'تقدر تسألني عن الأكل، التمرين، أو أي مشكلة تقابلك في أي وقت.',
    icon: ShieldCheck
  }
];

const PACKAGES = [
  {
    id: '1m',
    name: 'اشتراك شهر',
    duration: 'شهر',
    price: 750,
    badge: 'بداية مثالية',
    highlight: false,
    perks: ['خطة تدريبية مخصصة', 'نظام غذائي ببدائل مرنة', 'متابعة أسبوعية وتعديل مستمر', 'شات مباشر مع كوتش عمار']
  },
  {
    id: '3m',
    name: 'اشتراك 3 شهور',
    duration: '3 شهور',
    price: 1500,
    badge: 'الأكثر طلباً 🔥',
    highlight: true,
    perks: ['وفر 750 جنيه عن الشهري', 'برنامج تمرين متدرج (3 مراحل)', 'تحديث شهري كامل للنظام الغذائي', 'متابعة يومية + سجل أوزان PR']
  },
  {
    id: '6m',
    name: 'اشتراك 6 شهور',
    duration: '6 شهور',
    price: 2000,
    badge: 'أفضل قيمة 🏆',
    highlight: false,
    perks: ['وفر 2500 جنيه — تحول كامل', 'خطة شاملة للتنشيف أو التضخيم', 'تثبيت الوزن بعد الوصول للهدف', 'أولوية قصوى في الدعم والمتابعة']
  }
];

const DAYS_LIST = ['الكل', 'السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

const INITIAL_TRANSFORMATIONS = [
  {
    id: 'tr-1',
    client_label: 'أحمد س. — 26 سنة',
    duration: '12 أسبوع',
    result_summary: 'خسارة 14 كجم دهون مع زيادة القوة البدنية وبروز عضلات البطن',
    weight_before: 94,
    weight_after: 80,
    tag: 'تنشيف وشد',
    image_url: ''
  },
  {
    id: 'tr-2',
    client_label: 'رحمة ع. — 29 سنة',
    duration: '10 أسابيع',
    result_summary: 'نزول 9.5 كجم بمرونة كاملة في الأكل وتمرين منزلي بالدمبلز',
    weight_before: 78,
    weight_after: 68.5,
    tag: 'تمرين منزلي',
    image_url: ''
  },
  {
    id: 'tr-3',
    client_label: 'كريم م. — 23 سنة',
    duration: '16 أسبوع',
    result_summary: 'زيادة 7.5 كجم كتلة عضلية صافية ومضاعفة أوزان التمارين الأساسية',
    weight_before: 67,
    weight_after: 74.5,
    tag: 'تضخيم صافي',
    image_url: ''
  }
];

const INITIAL_CLIENTS = [
  {
    id: 'client-1',
    full_name: 'رحمة عبد العزيز',
    email: 'rahma@example.com',
    phone: '01012345678',
    role: 'client',
    payment_status: 'approved',
    package_name: '3 شهور',
    package_price: 1500,
    payment_method: 'فودافون كاش',
    payment_sender_number: '01012345678',
    goal: 'خسارة دهون وشد الجسم',
    current_weight: 68.5,
    target_weight: 62.0,
    intake_form: {
      age: '29', height: '165', target_shape: '62 كجم وجسم مشدود',
      chronic_diseases: 'لا يوجد', medications: 'لا يوجد', injuries: 'ألم بسيط في الركبة أحياناً',
      has_sleeve: false,
      home_equipment: 'دمبلز 5 و 10 كجم + حبل مقاومة + مات', days_per_week: '4 أيام', minutes_per_session: '45 دقيقة',
      meals_per_day: '3 وجبات + سناك', water_intake: '2.5 لتر', sleep_hours: '7 ساعات', stress_level: '5',
      waist_cm: '78', belly_cm: '86', hips_cm: '99', thigh_cm: '56'
    }
  },
  {
    id: 'client-2',
    full_name: 'أحمد محمود',
    email: 'ahmed@example.com',
    phone: '01122334455',
    role: 'client',
    payment_status: 'approved',
    package_name: '6 شهور',
    package_price: 2000,
    payment_method: 'فودافون كاش',
    payment_sender_number: '01122334455',
    goal: 'زيادة عضل وقوة',
    current_weight: 76.0,
    target_weight: 82.0,
    intake_form: {
      age: '24', height: '178', target_shape: '82 كجم عضل صافي',
      chronic_diseases: 'لا يوجد', medications: 'لا يوجد', injuries: 'لا يوجد',
      has_sleeve: false,
      home_equipment: 'اشتراك جيم كامل', days_per_week: '5 أيام', minutes_per_session: '60 دقيقة',
      meals_per_day: '4 وجبات', water_intake: '3.5 لتر', sleep_hours: '8 ساعات', stress_level: '4',
      waist_cm: '82', belly_cm: '84', hips_cm: '96', thigh_cm: '59'
    }
  },
  {
    id: 'client-pending-1',
    full_name: 'منى طارق (طلب جديد)',
    email: 'mona@example.com',
    phone: '01099887766',
    role: 'client',
    payment_status: 'pending_payment',
    package_name: '3 شهور',
    package_price: 1500,
    payment_method: 'فودافون كاش',
    payment_sender_number: '01099887766',
    payment_receipt_note: 'تم التحويل اليوم الساعة 3:15 عصراً - رقم العملية #884920',
    goal: 'خسارة دهون بعد التكميم',
    current_weight: 84.0,
    target_weight: 68.0,
    intake_form: {
      age: '32', height: '163', target_shape: '68 كجم بدون ترهل',
      chronic_diseases: 'لا يوجد', medications: 'فيتامينات باريأتريك', injuries: 'لا يوجد',
      has_sleeve: true, sleeve_date: 'منذ 5 شهور', sleeve_weight_change: 'من 105 إلى 84 كجم',
      sleeve_vitamins: 'ملتي فيتامين + كالسيوم + B12', sleeve_symptoms: 'دوخة خفيفة لو مشربتش مياه كفاية',
      home_equipment: 'دمبلز خفيفة + مات', days_per_week: '3 أيام', minutes_per_session: '35 دقيقة',
      meals_per_day: '5 وجبات صغيرة', water_intake: '2 لتر', sleep_hours: '7 ساعات', stress_level: '6',
      waist_cm: '92', belly_cm: '101', hips_cm: '112', thigh_cm: '64'
    }
  }
];

const INITIAL_WORKOUTS = [
  {
    id: 'w-1', client_id: 'client-1', day_name: 'السبت',
    title: 'تمرين الجزء العلوي (Upper Body)',
    video_url: 'https://www.youtube.com/watch?v=IODxDxX7oi4',
    sets_reps: '4 مجموعات × 12 تكرار',
    notes: 'التركيز على الحركة السلبية والنزول البطيء مع راحة 60 ثانية.',
    is_completed: true
  },
  {
    id: 'w-2', client_id: 'client-1', day_name: 'السبت',
    title: 'تمارين البطن والكور (Core Circuit)',
    video_url: '',
    sets_reps: '3 مجموعات × 45 ثانية بلانك',
    notes: 'حافظ على استقامة الظهر وتنفس بانتظام.',
    is_completed: false
  },
  {
    id: 'w-3', client_id: 'client-1', day_name: 'الاثنين',
    title: 'تمرين الجزء السفلي (Squats & Lunges)',
    video_url: 'https://www.youtube.com/watch?v=aclHkVaku9U',
    sets_reps: '4 مجموعات × 10 تكرارات',
    notes: 'ثبّت الكعبين على الأرض وانزل ببطء.',
    is_completed: false
  },
  {
    id: 'w-4', client_id: 'client-2', day_name: 'السبت',
    title: 'صدر وترايسبس (Push Day)',
    video_url: 'https://www.youtube.com/watch?v=IODxDxX7oi4',
    sets_reps: '4 مجموعات × 8-10 تكرارات',
    notes: 'زيادة تدريجية في الأوزان آخر مجموعتين.',
    is_completed: false
  }
];

const INITIAL_WORKOUT_LOGS = [
  { id: 'wl-1', workout_id: 'w-1', client_id: 'client-1', weight_kg: 7.5, sets_done: 4, reps_done: '12', equipment_note: 'دمبلز - أداء مريح', logged_at: '2026-11-15' },
  { id: 'wl-2', workout_id: 'w-1', client_id: 'client-1', weight_kg: 10, sets_done: 4, reps_done: '12-12-10-10', equipment_note: 'دمبلز - زودت الوزن', logged_at: '2026-11-22' },
  { id: 'wl-3', workout_id: 'w-4', client_id: 'client-2', weight_kg: 60, sets_done: 4, reps_done: '10-8-8-8', equipment_note: 'بار حر', logged_at: '2026-11-26' }
];

const INITIAL_MEALS = [
  { id: 'm-1', client_id: 'client-1', meal_type: 'الفطار', description: 'بيضة كاملة + 60جم عيش بلدي + 150جم زبادي دايت', calories: 360, protein: 24, is_completed: true },
  { id: 'm-2', client_id: 'client-1', meal_type: 'الغداء', description: '150جم صدور دجاج + 150جم أرز مطبوخ + طبق خضار', calories: 490, protein: 48, is_completed: false },
  { id: 'm-3', client_id: 'client-1', meal_type: 'سناك', description: 'موزة أو تفاحة + 10جم مكسرات نيئة', calories: 170, protein: 4, is_completed: false },
  { id: 'm-4', client_id: 'client-1', meal_type: 'العشاء', description: '150جم جبنة قريش + 40جم عيش بلدي + سلطة خضراء', calories: 310, protein: 26, is_completed: false }
];

const INITIAL_WEIGHT_LOGS = [
  { id: 'bw-1', client_id: 'client-1', weight: 71.2, logged_at: '10/15' },
  { id: 'bw-2', client_id: 'client-1', weight: 70.4, logged_at: '10/22' },
  { id: 'bw-3', client_id: 'client-1', weight: 69.8, logged_at: '10/29' },
  { id: 'bw-4', client_id: 'client-1', weight: 69.1, logged_at: '11/05' },
  { id: 'bw-5', client_id: 'client-1', weight: 68.5, logged_at: '11/12' }
];

const INITIAL_MESSAGES = [
  {
    id: 'msg-1', client_id: 'client-1', sender_role: 'client', sender_name: 'رحمة عبد العزيز',
    category: 'تمرين', related_item: 'تمرين الجزء السفلي (Squats & Lunges)',
    body: 'يا كوتش في آخر مجموعة سكوات حسيت بشد خفيف في الركبة فمكملتش آخر 3 عدات، أقلل الوزن؟',
    created_at: 'أمس • 06:20 م'
  },
  {
    id: 'msg-2', client_id: 'client-1', sender_role: 'coach', sender_name: 'كوتش عمار',
    category: 'تمرين', related_item: 'تمرين الجزء السفلي (Squats & Lunges)',
    body: 'عاش إنك وقفتي ومضغطتيش على الركبة! قللي الوزن 20% المرة الجاية وركزي على التسخين كويس.',
    created_at: 'أمس • 07:05 م'
  }
];

// =========================================================================
// 3. HELPERS
// =========================================================================
function getYouTubeEmbedUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const match = url.trim().match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : '';
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  fallbackCopy(text);
  return Promise.resolve();
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (_) {}
  ta.remove();
}

function safeLoad(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function safeSave(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}

async function sbRequest(cfg, endpoint, { method = 'GET', body, token, prefer } = {}) {
  if (!cfg?.url || !cfg?.anonKey) return { data: null, error: 'not_configured' };
  try {
    const headers = {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token || cfg.anonKey}`,
      'Content-Type': 'application/json'
    };
    if (prefer) headers.Prefer = prefer;
    const res = await fetch(`${cfg.url}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let parsed = null;
    try { parsed = text ? JSON.parse(text) : null; } catch (_) { parsed = text; }
    if (!res.ok) return { data: null, error: parsed?.msg || parsed?.message || parsed?.error_description || `HTTP ${res.status}` };
    return { data: parsed, error: null };
  } catch (err) {
    return { data: null, error: err?.message || 'network_error' };
  }
}

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch (_) {}
}

function analyzeReceiptImage(file, dataUrl) {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      const kb = Math.round((file.size || 0) / 1024);
      const flags = [];

      if (w < 240 || h < 240) flags.push('أبعاد الصورة صغيرة جداً عن لقطة شاشة طبيعية');
      if (kb < 8) flags.push('حجم الملف صغير بشكل غير معتاد');

      // Pixel variance check via canvas to detect blank/solid fake uploads
      let varianceOk = true;
      try {
        const canvas = document.createElement('canvas');
        const sw = 64, sh = 64;
        canvas.width = sw;
        canvas.height = sh;
        const c = canvas.getContext('2d');
        c.drawImage(img, 0, 0, sw, sh);
        const pixels = c.getImageData(0, 0, sw, sh).data;
        let sum = 0, sumSq = 0, count = sw * sh;
        for (let i = 0; i < pixels.length; i += 4) {
          const lum = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
          sum += lum;
          sumSq += lum * lum;
        }
        const mean = sum / count;
        const stdDev = Math.sqrt(Math.max(0, sumSq / count - mean * mean));
        if (stdDev < 12) {
          varianceOk = false;
          flags.push('الصورة تبدو فارغة أو بلون واحد بدون تفاصيل نصية');
        }
      } catch (_) {}

      const ratio = h > 0 ? (w / h) : 1;
      const isPhoneScreenshot = ratio <= 0.85 || (w >= 400 && h >= 400);
      const passed = flags.length === 0 && varianceOk && isPhoneScreenshot;

      resolve({
        status: passed ? 'verified' : 'warning',
        summary: passed
          ? 'صورة إيصال طبيعية وواضحة وجاهزة للقبول السريع'
          : (flags[0] || 'يُفضل مراجعة الصورة بعناية قبل التأكيد'),
        dimensions: `${w}×${h}`,
        sizeKb: kb,
        flags
      });
    };
    img.onerror = () => {
      resolve({
        status: 'warning',
        summary: 'تعذر قراءة الصورة — قد يكون الملف تالفاً',
        dimensions: 'غير معروف',
        sizeKb: Math.round((file.size || 0) / 1024),
        flags: ['ملف صورة غير صالح']
      });
    };
    img.src = dataUrl;
  });
}

// =========================================================================
// 4. MAIN REACT APPLICATION
// =========================================================================
// =========================================================================
// PORTFOLIO-INSPIRED MOTION COMPONENTS (Particles, Typed Text, 3D Tilt, Scroll Reveal)
// =========================================================================
function NarutoJutsuCanvas({ theme, enabled }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = null;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const isLight = theme === 'light';

    // 1. Floating Spinning Rasengans
    const rasengans = Array.from({ length: 4 }, (_, i) => ({
      x: (window.innerWidth / 4) * i + 120,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.65,
      vy: -0.35 - Math.random() * 0.4,
      r: 20 + Math.random() * 14,
      angle: Math.random() * Math.PI * 2,
      spin: 0.045 + Math.random() * 0.03
    }));

    // 2. Flying Rasenshurikens (cutting diagonally across the screen)
    const shurikens = Array.from({ length: 3 }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: (window.innerHeight / 3) * i + 80,
      vx: (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 1.1),
      vy: (Math.random() - 0.5) * 0.7,
      r: 30 + Math.random() * 12,
      angle: Math.random() * Math.PI * 2,
      spin: 0.16 + Math.random() * 0.06,
      trail: []
    }));

    // 3. Rotating Sharingan Eyes
    const sharingans = Array.from({ length: 3 }, (_, i) => ({
      x: window.innerWidth * (0.15 + i * 0.35),
      y: window.innerHeight * (0.2 + (i % 2) * 0.55),
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 22 + Math.random() * 10,
      angle: Math.random() * Math.PI * 2,
      spin: 0.022 + Math.random() * 0.015
    }));

    // 4. Interactive Chakra Click Ripples
    const ripples = [];
    const onClick = (e) => {
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        r: 8,
        maxR: 95,
        alpha: 0.85,
        isSharingan: Math.random() > 0.55
      });
    };
    window.addEventListener('click', onClick);

    const drawRasengan = (obj) => {
      ctx.save();
      ctx.translate(obj.x, obj.y);

      // Outer chakra glow
      const grad = ctx.createRadialGradient(0, 0, obj.r * 0.1, 0, 0, obj.r * 1.55);
      grad.addColorStop(0, isLight ? 'rgba(2, 132, 199, 0.55)' : 'rgba(224, 242, 254, 0.92)');
      grad.addColorStop(0.35, isLight ? 'rgba(14, 165, 233, 0.35)' : 'rgba(56, 189, 248, 0.65)');
      grad.addColorStop(0.7, isLight ? 'rgba(56, 189, 248, 0.12)' : 'rgba(14, 165, 233, 0.22)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, obj.r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Rotating swirling chakra arcs
      for (let k = 0; k < 5; k++) {
        ctx.save();
        ctx.rotate(obj.angle + (k * Math.PI) / 2.5);
        ctx.strokeStyle = isLight ? 'rgba(3, 105, 161, 0.42)' : 'rgba(186, 230, 253, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, obj.r * 0.92, obj.r * 0.42, k * 0.6, 0, Math.PI * 1.45);
        ctx.stroke();
        ctx.restore();
      }

      // Bright core
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.75)' : 'rgba(240, 249, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(0, 0, obj.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawRasenshuriken = (obj) => {
      // Wind trail
      for (let t = 0; t < obj.trail.length; t++) {
        const pt = obj.trail[t];
        const ratio = (t + 1) / obj.trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, obj.r * 0.32 * ratio, 0, Math.PI * 2);
        ctx.fillStyle = isLight
          ? `rgba(14, 165, 233, ${ratio * 0.12})`
          : `rgba(56, 189, 248, ${ratio * 0.18})`;
        ctx.fill();
      }

      ctx.save();
      ctx.translate(obj.x, obj.y);
      ctx.rotate(obj.angle);

      // 4 Curved Wind Shuriken Blades
      for (let b = 0; b < 4; b++) {
        ctx.save();
        ctx.rotate((b * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(obj.r * 0.65, -obj.r * 0.42, obj.r * 1.45, -obj.r * 0.12);
        ctx.quadraticCurveTo(obj.r * 0.72, obj.r * 0.25, 0, 0);
        ctx.fillStyle = isLight ? 'rgba(2, 132, 199, 0.28)' : 'rgba(125, 211, 252, 0.45)';
        ctx.strokeStyle = isLight ? 'rgba(3, 105, 161, 0.5)' : 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 1.3;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Center Rasengan Core
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, obj.r * 0.48);
      coreGrad.addColorStop(0, '#FFFFFF');
      coreGrad.addColorStop(0.5, isLight ? 'rgba(2, 132, 199, 0.7)' : 'rgba(56, 189, 248, 0.9)');
      coreGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, obj.r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawSharingan = (obj) => {
      ctx.save();
      ctx.translate(obj.x, obj.y);
      ctx.globalAlpha = isLight ? 0.35 : 0.58;

      // Crimson outer aura
      const aura = ctx.createRadialGradient(0, 0, obj.r * 0.6, 0, 0, obj.r * 1.45);
      aura.addColorStop(0, 'rgba(220, 38, 38, 0.45)');
      aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, obj.r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Crimson iris + black rim
      ctx.beginPath();
      ctx.arc(0, 0, obj.r, 0, Math.PI * 2);
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#09090B';
      ctx.stroke();

      // Inner tomoe track ring
      ctx.beginPath();
      ctx.arc(0, 0, obj.r * 0.58, 0, Math.PI * 2);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(9, 9, 11, 0.85)';
      ctx.stroke();

      // Center pupil
      ctx.beginPath();
      ctx.arc(0, 0, obj.r * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#09090B';
      ctx.fill();

      // 3 Rotating Curved Tomoe
      ctx.rotate(obj.angle);
      for (let t = 0; t < 3; t++) {
        ctx.save();
        ctx.rotate((t * Math.PI * 2) / 3);
        ctx.translate(obj.r * 0.58, 0);
        ctx.beginPath();
        ctx.arc(0, 0, obj.r * 0.14, 0, Math.PI * 2);
        ctx.fillStyle = '#09090B';
        ctx.fill();
        // Comma tail
        ctx.beginPath();
        ctx.moveTo(0, -obj.r * 0.13);
        ctx.quadraticCurveTo(obj.r * 0.18, -obj.r * 0.22, obj.r * 0.05, -obj.r * 0.34);
        ctx.quadraticCurveTo(obj.r * 0.04, -obj.r * 0.18, -obj.r * 0.08, -obj.r * 0.06);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Update & draw Rasengans
      for (const r of rasengans) {
        r.x += r.vx;
        r.y += r.vy;
        r.angle += r.spin;
        if (r.y < -r.r * 2) { r.y = canvas.height + r.r * 2; r.x = Math.random() * canvas.width; }
        if (r.x < -r.r * 2) r.x = canvas.width + r.r * 2;
        if (r.x > canvas.width + r.r * 2) r.x = -r.r * 2;
        drawRasengan(r);
      }

      // Update & draw Flying Rasenshurikens
      for (const s of shurikens) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 10) s.trail.shift();
        s.x += s.vx;
        s.y += s.vy;
        s.angle += s.spin;
        if (s.x > canvas.width + s.r * 2) { s.x = -s.r * 2; s.y = Math.random() * canvas.height; s.trail = []; }
        if (s.x < -s.r * 2) { s.x = canvas.width + s.r * 2; s.y = Math.random() * canvas.height; s.trail = []; }
        if (s.y < -s.r * 2) s.y = canvas.height + s.r * 2;
        if (s.y > canvas.height + s.r * 2) s.y = -s.r * 2;
        drawRasenshuriken(s);
      }

      // Update & draw Sharingans
      for (const sh of sharingans) {
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.angle += sh.spin;
        if (sh.x < sh.r || sh.x > canvas.width - sh.r) sh.vx *= -1;
        if (sh.y < sh.r || sh.y > canvas.height - sh.r) sh.vy *= -1;
        drawSharingan(sh);
      }

      // Draw interactive chakra click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 3.8;
        rp.alpha -= 0.032;
        if (rp.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = rp.isSharingan
          ? `rgba(220, 38, 38, ${rp.alpha})`
          : `rgba(56, 189, 248, ${rp.alpha})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };
    tick();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('click', onClick);
    };
  }, [theme, enabled]);

  if (!enabled) return null;
  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 pointer-events-none z-0 ${theme === 'light' ? 'opacity-65' : 'opacity-90'}`}
      aria-hidden="true"
    />
  );
}

function TypedHeadline({ strings }) {
  const [idx, setIdx] = useState(0);
  const [sub, setSub] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = strings[idx] || '';
    const speed = deleting ? 32 : 58;
    const timer = setTimeout(() => {
      if (!deleting && sub < current.length) {
        setSub(s => s + 1);
      } else if (!deleting && sub === current.length) {
        setTimeout(() => setDeleting(true), 1250);
      } else if (deleting && sub > 0) {
        setSub(s => s - 1);
      } else {
        setDeleting(false);
        setIdx(i => (i + 1) % strings.length);
      }
    }, speed);
    return () => clearTimeout(timer);
  }, [sub, deleting, idx, strings]);

  return (
    <span className="inline-flex items-center">
      <span>{(strings[idx] || '').slice(0, sub)}</span>
      <span className="inline-block w-0.5 h-6 sm:h-8 bg-[#E84C14] mr-1 animate-pulse" />
    </span>
  );
}

function TiltBox({ children, className = '' }) {
  const [style, setStyle] = useState({ transform: 'perspective(900px) rotateX(0deg) rotateY(0deg)' });
  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setStyle({
      transform: `perspective(900px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`,
      transition: 'transform 0.12s ease-out'
    });
  };
  const handleLeave = () => {
    setStyle({
      transform: 'perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
      transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
    });
  };
  return (
    <div onMouseMove={handleMove} onMouseLeave={handleLeave} style={style} className={className}>
      {children}
    </div>
  );
}

function RevealSection({ children, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-7'} ${className}`}
    >
      {children}
    </div>
  );
}

const TYPED_GOALS = [
  'خسارة الدهون وشد الجسم بدون حرمان',
  'تضخيم عضلي صافي ومضاعفة أوزانك',
  'متابعة يومية ونظام غذائي مرن ببدائل',
  'برامج آمنة ومخصصة لما بعد التكميم'
];

export default function App() {
  // Navigation View: 'landing' | 'login' | 'register' | 'pending' | 'client' | 'coach'
  const [view, setView] = useState('landing');
  const [theme, setTheme] = useState(() => safeLoad('naruto_theme', 'dark'));
  // Naruto Jutsu FX permanently enabled
  const [toast, setToast] = useState(null);
  useEffect(() => { safeSave('naruto_theme', theme); }, [theme]);

  // Supabase connection config (REST-ready)
  const [sbConfig, setSbConfig] = useState(() => {
    const saved = safeLoad('naruto_sb_config', DEFAULT_SUPABASE_CONFIG);
    return {
      url: saved.url || DEFAULT_SUPABASE_CONFIG.url,
      anonKey: saved.anonKey || DEFAULT_SUPABASE_CONFIG.anonKey
    };
  });
  const [showSbModal, setShowSbModal] = useState(false);
  const [sbModalTab, setSbModalTab] = useState('connect');
  const isSupabaseConnected = Boolean(sbConfig.url && sbConfig.anonKey);

  // Core Data State (persisted locally in Demo Mode so nothing is lost on refresh)
  const [sbToken, setSbToken] = useState(() => safeLoad('naruto_sb_token', ''));
  const [coachSettings, setCoachSettings] = useState(() => {
    const saved = safeLoad('naruto_coach_settings', null);
    return {
      coach_name: saved?.coach_name || 'كوتش عمار',
      vodafone_cash: (!saved?.vodafone_cash || saved.vodafone_cash === '0100 000 0000') ? VODAFONE_CASH_NUMBER : saved.vodafone_cash,
      whatsapp_number: (!saved?.whatsapp_number || saved.whatsapp_number === '0100 000 0000') ? VODAFONE_CASH_NUMBER : saved.whatsapp_number,
      active_clients_count: saved?.active_clients_count ?? 47,
      transformations_count: saved?.transformations_count ?? 33,
      commitment_rate: saved?.commitment_rate || '100%',
      alert_webhook_url: saved?.alert_webhook_url || ''
    };
  });
  const [notifications, setNotifications] = useState(() =>
    safeLoad('naruto_notifications', [
      {
        id: 'notif-init-1',
        client_id: 'client-pending-1',
        title: '🔥 طلب اشتراك ودفع جديد',
        body: 'منى طارق أرسلت استمارة الاشتراك وإيصال تحويل 1500 جنيه (باقة 3 شهور) من 01099887766',
        created_at: 'منذ 5 دقائق',
        is_read: false
      }
    ])
  );
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [transformations, setTransformations] = useState(() =>
    safeLoad('naruto_transformations', INITIAL_TRANSFORMATIONS)
  );
  const [clients, setClients] = useState(() => safeLoad('naruto_clients', INITIAL_CLIENTS));
  const [workouts, setWorkouts] = useState(() => safeLoad('naruto_workouts', INITIAL_WORKOUTS));
  const [workoutLogs, setWorkoutLogs] = useState(() => safeLoad('naruto_workout_logs', INITIAL_WORKOUT_LOGS));
  const [meals, setMeals] = useState(() => safeLoad('naruto_meals', INITIAL_MEALS));
  const [weightLogs, setWeightLogs] = useState(() => safeLoad('naruto_weight_logs', INITIAL_WEIGHT_LOGS));
  const [messages, setMessages] = useState(() => safeLoad('naruto_messages', INITIAL_MESSAGES));

  // Authenticated session
  const [currentUser, setCurrentUser] = useState(null);

  // Persist demo state safely
  useEffect(() => { safeSave('naruto_coach_settings', coachSettings); }, [coachSettings]);
  useEffect(() => { safeSave('naruto_transformations', transformations); }, [transformations]);
  useEffect(() => { safeSave('naruto_clients', clients); }, [clients]);
  useEffect(() => { safeSave('naruto_workouts', workouts); }, [workouts]);
  useEffect(() => { safeSave('naruto_workout_logs', workoutLogs); }, [workoutLogs]);
  useEffect(() => { safeSave('naruto_meals', meals); }, [meals]);
  useEffect(() => { safeSave('naruto_weight_logs', weightLogs); }, [weightLogs]);
  useEffect(() => { safeSave('naruto_messages', messages); }, [messages]);
  useEffect(() => { safeSave('naruto_notifications', notifications); }, [notifications]);

  // Load public coach_settings & transformations live from Supabase on startup
  useEffect(() => {
    if (!isSupabaseConnected) return;
    (async () => {
      const [sRes, tRes] = await Promise.all([
        sbRequest(sbConfig, '/rest/v1/coach_settings?id=eq.1&select=*'),
        sbRequest(sbConfig, '/rest/v1/transformations?order=created_at.desc')
      ]);
      if (Array.isArray(sRes.data) && sRes.data[0]) {
        setCoachSettings(prev => ({ ...prev, ...sRes.data[0] }));
      }
      if (Array.isArray(tRes.data) && tRes.data.length) {
        setTransformations(tRes.data);
      }
    })();
  }, [isSupabaseConnected, sbConfig.url, sbConfig.anonKey]);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(prev => (prev && Date.now() - prev.id >= 2900 ? null : prev)), 3100);
  };

  // =========================================================================
  // REGISTRATION + 42-QUESTION INTAKE FORM + PAYMENT GATE STATE
  // =========================================================================
  const [regStep, setRegStep] = useState(1); // 1..5
  const [regForm, setRegForm] = useState({
    // Package & Account
    package_id: '3m',
    email: '',
    password: '',
    phone: '',
    // Section 1: Basic Info
    full_name: '', age: '', height: '', current_weight: '', target_weight: '', target_shape: '',
    goal: 'خسارة دهون وشد الجسم',
    // Section 2: Health
    chronic_diseases: 'لا يوجد', medications: 'لا يوجد', heart_bp_sugar: 'لا يوجد',
    injuries: 'لا يوجد', doctor_restrictions: 'لا يوجد',
    // Section 3: Gastric Sleeve (Optional toggle)
    has_sleeve: false, sleeve_date: '', sleeve_weight_change: '', sleeve_complications: '',
    sleeve_vitamins: '', sleeve_last_labs: '', sleeve_symptoms: '', sleeve_food_limits: '',
    // Section 4: Training
    doctor_allows_training: 'نعم', home_equipment: '', days_per_week: '4 أيام',
    minutes_per_session: '45 دقيقة', activity_level: 'متوسط', stairs_mobility: 'نعم بشكل طبيعي',
    painful_moves: 'لا يوجد',
    // Section 5: Nutrition
    meals_per_day: '3 وجبات', liked_disliked_foods: '', problem_foods: 'لا يوجد',
    water_intake: '2 لتر', caffeine_soda: 'قهوة وشاي فقط', night_sweets: 'أحياناً',
    has_food_scale: 'نعم',
    // Section 6: Lifestyle
    day_nature: 'أغلب اليوم قعدة', sleep_hours: '7 ساعات', sleep_schedule: '12 ص - 7 ص', stress_level: '5',
    // Section 7: Measurements & Photos
    waist_cm: '', belly_cm: '', hips_cm: '', thigh_cm: '', photos_note: '',
    // Payment Gate
    payment_method: 'فودافون كاش',
    payment_sender_number: '',
    payment_receipt_note: '',
    payment_receipt_preview: '',
    receipt_analysis: null
  });
  const [isAnalyzingReceipt, setIsAnalyzingReceipt] = useState(false);

  const selectedPackage = PACKAGES.find(p => p.id === regForm.package_id) || PACKAGES[1];

  const startRegistration = (pkgId = '3m') => {
    setRegForm(prev => ({ ...prev, package_id: pkgId }));
    setRegStep(1);
    setView('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReceiptUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsAnalyzingReceipt(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const analysis = await analyzeReceiptImage(file, dataUrl);
      setRegForm(prev => ({
        ...prev,
        payment_receipt_preview: dataUrl,
        receipt_analysis: analysis
      }));
      setIsAnalyzingReceipt(false);
      if (analysis.status === 'verified') {
        notify('✅ تم فحص صورة الإيصال: الصورة طبيعية وواضحة!');
      } else {
        notify('⚠️ تم رفع الصورة مع ملاحظة للفحص: ' + analysis.summary, 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitRegistration = async (e) => {
    e.preventDefault();
    if (!regForm.full_name.trim() || !regForm.email.trim() || !regForm.password.trim()) {
      notify('يرجى استكمال الاسم والبريد الإلكتروني وكلمة المرور في الخطوة الأولى', 'error');
      setRegStep(1);
      return;
    }
    if (!regForm.payment_sender_number.trim()) {
      notify('يرجى إدخال رقم المحفظة أو الحساب المحوّل منه لتأكيد الدفع', 'error');
      return;
    }

    const newClient = {
      id: 'client-' + Date.now(),
      full_name: regForm.full_name.trim(),
      email: regForm.email.trim().toLowerCase(),
      password: regForm.password,
      phone: regForm.phone.trim(),
      role: 'client',
      payment_status: 'pending_payment', // BLOCKED UNTIL COACH AMMAR APPROVES PAYMENT
      package_name: selectedPackage.duration,
      package_price: selectedPackage.price,
      payment_method: regForm.payment_method,
      payment_sender_number: regForm.payment_sender_number.trim(),
      payment_receipt_note: regForm.payment_receipt_note.trim(),
      payment_receipt_preview: regForm.payment_receipt_preview,
      receipt_analysis: regForm.receipt_analysis || { status: 'warning', summary: 'لم يتم إرفاق صورة إيصال (تحقق بالرقم فقط)', dimensions: '—', sizeKb: 0, flags: [] },
      goal: regForm.goal,
      current_weight: parseFloat(regForm.current_weight) || 70,
      target_weight: parseFloat(regForm.target_weight) || 65,
      intake_form: { ...regForm }
    };

    const alertItem = {
      id: 'notif-' + Date.now(),
      client_id: newClient.id,
      title: `🔥 دفع جديد: ${newClient.full_name} (${selectedPackage.price} ج)`,
      body: `باقة ${selectedPackage.duration} عبر ${newClient.payment_method} من ${newClient.payment_sender_number} — ${newClient.receipt_analysis.status === 'verified' ? 'فحص الصورة: طبيعية ✓' : 'تحتاج مراجعة الصورة'}`,
      created_at: 'الآن (لحظي)',
      is_read: false
    };

    // Live Supabase Auth SignUp + Profile & Notification sync (with safe fallback)
    if (isSupabaseConnected) {
      const signUpRes = await sbRequest(sbConfig, '/auth/v1/signup', {
        method: 'POST',
        body: {
          email: newClient.email,
          password: newClient.password,
          data: { full_name: newClient.full_name }
        }
      });
      const authToken = signUpRes.data?.access_token || '';
      const authUid = signUpRes.data?.user?.id || signUpRes.data?.id || '';
      if (authUid && authToken) {
        newClient.id = authUid;
        setSbToken(authToken);
        safeSave('naruto_sb_token', authToken);
        await sbRequest(sbConfig, `/rest/v1/profiles?id=eq.${authUid}`, {
          method: 'PATCH',
          token: authToken,
          body: {
            full_name: newClient.full_name,
            phone: newClient.phone,
            package_name: newClient.package_name,
            package_price: newClient.package_price,
            payment_method: 'فودافون كاش',
            payment_sender_number: newClient.payment_sender_number,
            payment_receipt_note: newClient.payment_receipt_note,
            goal: newClient.goal,
            current_weight: newClient.current_weight,
            target_weight: newClient.target_weight,
            intake_form: newClient.intake_form
          }
        });
        await sbRequest(sbConfig, '/rest/v1/notifications', {
          method: 'POST',
          token: authToken,
          body: {
            client_id: authUid,
            title: alertItem.title,
            body: alertItem.body,
            type: 'payment'
          }
        });
      }
    }

    setClients(prev => [newClient, ...prev]);
    setNotifications(prev => [alertItem, ...prev]);
    playNotificationChime();

    // Browser Notification if granted
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
        new window.Notification(alertItem.title, { body: alertItem.body });
      }
    } catch (_) {}

    // Optional HTTPS Webhook (e.g. Telegram/Discord/Make) for instant mobile ping
    if (coachSettings.alert_webhook_url && coachSettings.alert_webhook_url.startsWith('https://')) {
      fetch(coachSettings.alert_webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'new_payment_request', ...alertItem, client: { name: newClient.full_name, phone: newClient.phone, package: selectedPackage.duration, price: selectedPackage.price } })
      }).catch(() => {});
    }

    setCurrentUser(newClient);
    setView('pending');
    notify('⚡ تم إرسال طلبك وتنبيه لحظي مباشر لكوتش عمار الآن!');
  };

  // =========================================================================
  // LOGIN HANDLER (ENFORCES PAYMENT APPROVAL GATE)
  // =========================================================================
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const loadLiveDataFromSupabase = async (token, profile) => {
    if (!token || !isSupabaseConnected) return;
    if (profile.role === 'coach') {
      const [cRes, wRes, wlRes, mRes, bwRes, msgRes, nRes] = await Promise.all([
        sbRequest(sbConfig, '/rest/v1/profiles?role=eq.client&order=created_at.desc', { token }),
        sbRequest(sbConfig, '/rest/v1/workouts?order=created_at.asc', { token }),
        sbRequest(sbConfig, '/rest/v1/workout_logs?order=logged_at.desc', { token }),
        sbRequest(sbConfig, '/rest/v1/meals?order=created_at.asc', { token }),
        sbRequest(sbConfig, '/rest/v1/weight_logs?order=logged_at.asc', { token }),
        sbRequest(sbConfig, '/rest/v1/messages?order=created_at.asc', { token }),
        sbRequest(sbConfig, '/rest/v1/notifications?order=created_at.desc', { token })
      ]);
      if (Array.isArray(cRes.data) && cRes.data.length) setClients(cRes.data);
      if (Array.isArray(wRes.data)) setWorkouts(wRes.data);
      if (Array.isArray(wlRes.data)) setWorkoutLogs(wlRes.data);
      if (Array.isArray(mRes.data)) setMeals(mRes.data);
      if (Array.isArray(bwRes.data)) setWeightLogs(bwRes.data);
      if (Array.isArray(msgRes.data)) setMessages(msgRes.data);
      if (Array.isArray(nRes.data) && nRes.data.length) setNotifications(nRes.data);
    } else {
      const uid = profile.id;
      const [wRes, wlRes, mRes, bwRes, msgRes] = await Promise.all([
        sbRequest(sbConfig, `/rest/v1/workouts?client_id=eq.${uid}&order=created_at.asc`, { token }),
        sbRequest(sbConfig, `/rest/v1/workout_logs?client_id=eq.${uid}&order=logged_at.desc`, { token }),
        sbRequest(sbConfig, `/rest/v1/meals?client_id=eq.${uid}&order=created_at.asc`, { token }),
        sbRequest(sbConfig, `/rest/v1/weight_logs?client_id=eq.${uid}&order=logged_at.asc`, { token }),
        sbRequest(sbConfig, `/rest/v1/messages?client_id=eq.${uid}&order=created_at.asc`, { token })
      ]);
      if (Array.isArray(wRes.data)) setWorkouts(wRes.data);
      if (Array.isArray(wlRes.data)) setWorkoutLogs(wlRes.data);
      if (Array.isArray(mRes.data)) setMeals(mRes.data);
      if (Array.isArray(bwRes.data)) setWeightLogs(bwRes.data);
      if (Array.isArray(msgRes.data)) setMessages(msgRes.data);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    const normalized = loginEmail.trim().toLowerCase();

    // Try live Supabase Auth first when configured
    if (isSupabaseConnected) {
      const authRes = await sbRequest(sbConfig, '/auth/v1/token?grant_type=password', {
        method: 'POST',
        body: { email: normalized, password: loginPassword }
      });
      if (authRes.data?.access_token && authRes.data?.user?.id) {
        const token = authRes.data.access_token;
        const uid = authRes.data.user.id;
        setSbToken(token);
        safeSave('naruto_sb_token', token);
        const profRes = await sbRequest(sbConfig, `/rest/v1/profiles?id=eq.${uid}&select=*`, { token });
        const prof = Array.isArray(profRes.data) ? profRes.data[0] : null;
        if (prof) {
          setCurrentUser(prof);
          if (prof.role === 'coach') {
            await loadLiveDataFromSupabase(token, prof);
            setView('coach');
            notify(`مرحباً بعودتك يا ${prof.full_name || coachSettings.coach_name} (متصل بـ Supabase)!`);
            return;
          }
          if (prof.payment_status !== 'approved') {
            setView('pending');
            return;
          }
          await loadLiveDataFromSupabase(token, prof);
          setView('client');
          notify(`أهلاً بك يا ${prof.full_name} 🔥`);
          return;
        }
      }
    }

    // Fallback to local demo mode
    if (normalized === COACH_EMAIL || normalized === 'coach@naruto.com' || normalized === 'ammar@naruto.com') {
      setCurrentUser({ id: 'coach-ammar', full_name: coachSettings.coach_name, email: COACH_EMAIL, role: 'coach' });
      setView('coach');
      notify(`مرحباً بعودتك يا ${coachSettings.coach_name}!`);
      return;
    }

    const found = clients.find(c => (c.email || '').toLowerCase() === normalized);
    if (!found) {
      setLoginError('بيانات الدخول غير صحيحة أو لم يتم العثور على الحساب. اشترك أولاً أو جرّب الدخول السريع بالأسفل.');
      return;
    }
    if (found.payment_status !== 'approved') {
      setCurrentUser(found);
      setView('pending');
      return;
    }
    setCurrentUser(found);
    setView('client');
    notify(`أهلاً بك يا ${found.full_name} 🔥`);
  };

  // =========================================================================
  // CLIENT DASHBOARD STATE & ACTIONS
  // =========================================================================
  const [selectedDay, setSelectedDay] = useState('الكل');
  const [chatCategory, setChatCategory] = useState('عام');
  const [chatRelated, setChatRelated] = useState('');
  const [chatBody, setChatBody] = useState('');
  const [newWeightVal, setNewWeightVal] = useState('');
  const [wLogDrafts, setWLogDrafts] = useState({});

  const activeClientProfile = useMemo(() => {
    if (!currentUser || currentUser.role !== 'client') return null;
    return clients.find(c => c.id === currentUser.id) || currentUser;
  }, [currentUser, clients]);

  const toggleWorkoutDone = (workoutId) => {
    setWorkouts(prev => prev.map(w => {
      if (w.id !== workoutId) return w;
      const next = !w.is_completed;
      if (next) notify('🔥 عاش يا بطل! تم نقل التمرين لقسم التمارين المنجزة');
      return { ...w, is_completed: next };
    }));
  };

  const toggleMealDone = (mealId) => {
    setMeals(prev => prev.map(m => m.id === mealId ? { ...m, is_completed: !m.is_completed } : m));
  };

  const handleAddWorkoutLog = (e, workoutId) => {
    e.preventDefault();
    const draft = wLogDrafts[workoutId] || {};
    const weight = parseFloat(draft.weight_kg);
    const sets = parseInt(draft.sets_done || '4', 10);
    const reps = (draft.reps_done || '').trim();
    if (isNaN(weight) || !reps || !activeClientProfile) {
      notify('أدخل الوزن والعدّات بشكل صحيح', 'error');
      return;
    }

    const prevLogs = workoutLogs.filter(l => l.workout_id === workoutId && l.client_id === activeClientProfile.id);
    const prevMax = prevLogs.length ? Math.max(...prevLogs.map(l => Number(l.weight_kg) || 0)) : 0;

    const entry = {
      id: 'wl-' + Date.now(),
      workout_id: workoutId,
      client_id: activeClientProfile.id,
      weight_kg: weight,
      sets_done: sets,
      reps_done: reps,
      equipment_note: (draft.equipment_note || '').trim(),
      logged_at: new Date().toISOString().split('T')[0]
    };

    setWorkoutLogs(prev => [entry, ...prev]);
    setWLogDrafts(prev => ({ ...prev, [workoutId]: { ...draft, equipment_note: '' } }));
    if (prevLogs.length > 0 && weight > prevMax) {
      notify('🏆 رقم قياسي جديد (PR)! تم حفظ الوزن الجديد بنجاح');
    } else {
      notify('تم حفظ الوزن والعدّات في سجلك بنجاح');
    }
  };

  const handleSendClientMessage = (e) => {
    e.preventDefault();
    if (!chatBody.trim() || !activeClientProfile) return;
    const msg = {
      id: 'msg-' + Date.now(),
      client_id: activeClientProfile.id,
      sender_role: 'client',
      sender_name: activeClientProfile.full_name,
      category: chatCategory,
      related_item: chatRelated.trim(),
      body: chatBody.trim(),
      created_at: 'الآن'
    };
    setMessages(prev => [...prev, msg]);
    setChatBody('');
    setChatRelated('');
    notify('تم إرسال ملاحظتك لكوتش عمار!');
  };

  const handleAddBodyWeight = (e) => {
    e.preventDefault();
    const w = parseFloat(newWeightVal);
    if (isNaN(w) || !activeClientProfile) return;
    const today = new Date();
    const label = `${today.getMonth() + 1}/${today.getDate()}`;
    setWeightLogs(prev => [...prev, { id: 'bw-' + Date.now(), client_id: activeClientProfile.id, weight: w, logged_at: label }]);
    setClients(prev => prev.map(c => c.id === activeClientProfile.id ? { ...c, current_weight: w } : c));
    setNewWeightVal('');
    notify('تم تسجيل وزنك الجديد وتحديث المنحنى!');
  };

  // =========================================================================
  // COACH AMMAR ADMIN PANEL STATE & ACTIONS
  // =========================================================================
  const [coachSection, setCoachSection] = useState('approvals'); // 'approvals' | 'clients' | 'branding'
  const [selectedClientId, setSelectedClientId] = useState('client-1');
  const [coachClientTab, setCoachClientTab] = useState('workouts'); // 'workouts' | 'meals' | 'chat' | 'intake'
  const [newWorkout, setNewWorkout] = useState({ day_name: 'السبت', title: '', sets_reps: '', video_url: '', notes: '' });
  const [newMeal, setNewMeal] = useState({ meal_type: 'الفطار', description: '', calories: '', protein: '' });
  const [coachReplyText, setCoachReplyText] = useState('');
  const [newTrans, setNewTrans] = useState({ client_label: '', duration: '', result_summary: '', weight_before: '', weight_after: '', tag: 'تنشيف', image_url: '' });

  const approvedClients = clients.filter(c => c.payment_status === 'approved');
  const pendingClients = clients.filter(c => c.payment_status === 'pending_payment');

  const approveClientPayment = (clientId) => {
    setClients(prev => prev.map(c => c.id === clientId ? { ...c, payment_status: 'approved' } : c));
    setSelectedClientId(clientId);
    if (sbToken && isSupabaseConnected) {
      sbRequest(sbConfig, `/rest/v1/profiles?id=eq.${clientId}`, {
        method: 'PATCH',
        token: sbToken,
        body: { payment_status: 'approved' }
      });
    }
    notify('✅ تم تأكيد الدفع وتفعيل حساب المتدرب فوراً!');
  };

  const rejectClientPayment = (clientId) => {
    setClients(prev => prev.map(c => c.id === clientId ? { ...c, payment_status: 'rejected' } : c));
    notify('تم رفض الطلب — لن يتمكن من الدخول للوحة المتدرب', 'error');
  };

  const handleCoachAddWorkout = (e) => {
    e.preventDefault();
    if (!newWorkout.title.trim() || !selectedClientId) return;
    setWorkouts(prev => [...prev, {
      id: 'w-' + Date.now(),
      client_id: selectedClientId,
      ...newWorkout,
      is_completed: false
    }]);
    setNewWorkout({ day_name: 'السبت', title: '', sets_reps: '', video_url: '', notes: '' });
    notify('تمت إضافة التمرين بالفيديو للمتدرب بنجاح!');
  };

  const handleCoachAddMeal = (e) => {
    e.preventDefault();
    if (!newMeal.description.trim() || !selectedClientId) return;
    setMeals(prev => [...prev, {
      id: 'm-' + Date.now(),
      client_id: selectedClientId,
      meal_type: newMeal.meal_type,
      description: newMeal.description.trim(),
      calories: parseInt(newMeal.calories, 10) || 0,
      protein: parseInt(newMeal.protein, 10) || 0,
      is_completed: false
    }]);
    setNewMeal({ meal_type: 'الفطار', description: '', calories: '', protein: '' });
    notify('تمت إضافة الوجبة للنظام الغذائي!');
  };

  const handleCoachReply = (e) => {
    e.preventDefault();
    if (!coachReplyText.trim() || !selectedClientId) return;
    setMessages(prev => [...prev, {
      id: 'msg-' + Date.now(),
      client_id: selectedClientId,
      sender_role: 'coach',
      sender_name: coachSettings.coach_name,
      category: 'عام',
      related_item: '',
      body: coachReplyText.trim(),
      created_at: 'الآن'
    }]);
    setCoachReplyText('');
    notify('تم إرسال ردك للمتدرب!');
  };

  const handleTransformationImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setNewTrans(prev => ({ ...prev, image_url: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const handleSaveCoachSettings = async () => {
    safeSave('naruto_coach_settings', coachSettings);
    if (sbToken && isSupabaseConnected) {
      await sbRequest(sbConfig, '/rest/v1/coach_settings?id=eq.1', {
        method: 'PATCH',
        token: sbToken,
        body: {
          coach_name: coachSettings.coach_name,
          vodafone_cash: coachSettings.vodafone_cash,
          whatsapp_number: coachSettings.vodafone_cash,
          active_clients_count: Number(coachSettings.active_clients_count) || 0,
          transformations_count: Number(coachSettings.transformations_count) || 0,
          commitment_rate: coachSettings.commitment_rate || '100%'
        }
      });
    }
    notify('✅ تم حفظ الإحصائيات وأرقام الدفع وتحديث الصفحة الرئيسية فوراً!');
  };

  const handleAddTransformation = async (e) => {
    e.preventDefault();
    if (!newTrans.client_label.trim() || !newTrans.result_summary.trim()) return;
    const item = {
      id: 'tr-' + Date.now(),
      ...newTrans,
      weight_before: parseFloat(newTrans.weight_before) || 0,
      weight_after: parseFloat(newTrans.weight_after) || 0
    };
    setTransformations(prev => [item, ...prev]);
    if (sbToken && isSupabaseConnected) {
      await sbRequest(sbConfig, '/rest/v1/transformations', {
        method: 'POST',
        token: sbToken,
        body: {
          client_label: item.client_label,
          duration: item.duration,
          result_summary: item.result_summary,
          weight_before: item.weight_before,
          weight_after: item.weight_after,
          image_url: item.image_url
        }
      });
    }
    setNewTrans({ client_label: '', duration: '', result_summary: '', weight_before: '', weight_after: '', tag: 'تنشيف', image_url: '' });
    notify('تمت إضافة التحول الجديد للصفحة الرئيسية!');
  };

  const handleDeleteTransformation = async (trId) => {
    setTransformations(prev => prev.filter(t => t.id !== trId));
    if (sbToken && isSupabaseConnected) {
      await sbRequest(sbConfig, `/rest/v1/transformations?id=eq.${trId}`, {
        method: 'DELETE',
        token: sbToken
      });
    }
    notify('تم حذف التحول من الصفحة الرئيسية', 'info');
  };

  // =========================================================================
  // RENDER
  // =========================================================================
  return (
    <div
      dir="rtl"
      data-theme={theme}
      className="naruto-root min-h-screen selection:bg-[#E84C14]/35 selection:text-white transition-colors duration-500"
      style={{ fontFamily: "'Tajawal', sans-serif" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&display=swap');

        .naruto-root[data-theme="dark"] {
          background-color: #0B0C0C;
          color: #F4ECDC;
        }
        .naruto-root[data-theme="light"] {
          background-color: #F5F2EC;
          color: #111312;
        }
        .naruto-root[data-theme="light"] header {
          background-color: rgba(255, 255, 255, 0.94) !important;
          border-color: #E2D9CE !important;
          box-shadow: 0 2px 14px rgba(17, 19, 18, 0.05);
        }
        .naruto-root[data-theme="light"] .brand-title-text {
          background: linear-gradient(270deg, #111312 0%, #C23B0A 60%, #E84C14 100%) !important;
          -webkit-background-clip: text !important;
          -webkit-text-fill-color: transparent !important;
        }
        .naruto-root[data-theme="light"] .fire-card {
          background: #FFFFFF !important;
          border-color: #DFD6CA !important;
          box-shadow: 0 8px 24px rgba(17, 19, 18, 0.06);
        }
        .naruto-root[data-theme="light"] .fire-card:hover {
          border-color: #E84C14 !important;
          box-shadow: 0 14px 32px rgba(232, 76, 20, 0.14);
        }
        .naruto-root[data-theme="light"] .highlight-offer-card {
          background: linear-gradient(180deg, #FFF7ED 0%, #FFFFFF 100%) !important;
          border-color: #E84C14 !important;
          box-shadow: 0 16px 36px rgba(232, 76, 20, 0.16) !important;
        }
        .naruto-root[data-theme="light"] .trans-banner-box {
          background: linear-gradient(135deg, #FFF3E6 0%, #FDFBF7 100%) !important;
          border-color: #E5D7C6 !important;
        }
        .naruto-root[data-theme="light"] .payment-banner-box {
          background: linear-gradient(270deg, #FFF4EC 0%, #FFFFFF 100%) !important;
          border-color: #E84C14 !important;
        }
        .naruto-root[data-theme="light"] .bg-\[\#0D0E0E\],
        .naruto-root[data-theme="light"] .bg-\[\#141615\],
        .naruto-root[data-theme="light"] .bg-\[\#151716\],
        .naruto-root[data-theme="light"] .bg-\[\#161817\],
        .naruto-root[data-theme="light"] .bg-\[\#171918\],
        .naruto-root[data-theme="light"] .bg-\[\#1D201E\],
        .naruto-root[data-theme="light"] .bg-\[\#1B1E1C\],
        .naruto-root[data-theme="light"] .bg-\[\#0E100F\],
        .naruto-root[data-theme="light"] .bg-\[\#111312\],
        .naruto-root[data-theme="light"] .bg-\[\#222523\] {
          background-color: #F9F7F3 !important;
          border-color: #DFD6CA !important;
          color: #111312 !important;
        }
        .naruto-root[data-theme="light"] input,
        .naruto-root[data-theme="light"] select,
        .naruto-root[data-theme="light"] textarea {
          background-color: #FFFFFF !important;
          color: #111312 !important;
          border-color: #CFC4B6 !important;
        }
        .naruto-root[data-theme="light"] input::placeholder,
        .naruto-root[data-theme="light"] textarea::placeholder {
          color: #6B6359 !important;
        }
        /* Bulletproof High-Contrast Typography in Light Mode (Zero Washed-Out Text) */
        .naruto-root[data-theme="light"] [class*="bg-[#0D0E0E]"],
        .naruto-root[data-theme="light"] [class*="bg-[#141615]"],
        .naruto-root[data-theme="light"] [class*="bg-[#151716]"],
        .naruto-root[data-theme="light"] [class*="bg-[#161817]"],
        .naruto-root[data-theme="light"] [class*="bg-[#171918]"],
        .naruto-root[data-theme="light"] [class*="bg-[#1D201E]"],
        .naruto-root[data-theme="light"] [class*="bg-[#1B1E1C]"],
        .naruto-root[data-theme="light"] [class*="bg-[#0E100F]"],
        .naruto-root[data-theme="light"] [class*="bg-[#111312]"],
        .naruto-root[data-theme="light"] [class*="bg-[#222523]"] {
          background-color: #FFFFFF !important;
          border-color: #DCD2C5 !important;
          color: #0F1110 !important;
        }
        .naruto-root[data-theme="light"] h1,
        .naruto-root[data-theme="light"] h2,
        .naruto-root[data-theme="light"] h3,
        .naruto-root[data-theme="light"] h4,
        .naruto-root[data-theme="light"] p,
        .naruto-root[data-theme="light"] li,
        .naruto-root[data-theme="light"] label,
        .naruto-root[data-theme="light"] blockquote,
        .naruto-root[data-theme="light"] b,
        .naruto-root[data-theme="light"] strong,
        .naruto-root[data-theme="light"] [class*="text-white"],
        .naruto-root[data-theme="light"] [class*="text-[#F4ECDC]"],
        .naruto-root[data-theme="light"] [class*="text-[#D6CCBC]"] {
          color: #0F1110 !important;
        }
        .naruto-root[data-theme="light"] [class*="text-[#B0A695]"] {
          color: #3D3730 !important;
        }
        .naruto-root[data-theme="light"] [class*="text-[#F6B819]"] {
          color: #B54708 !important;
        }
        .naruto-root[data-theme="light"] [class*="text-[#E84C14]"] {
          color: #C2360A !important;
        }
        .naruto-root[data-theme="light"] .typed-gradient-text {
          background: linear-gradient(270deg, #B91C1C 0%, #C2410C 100%) !important;
          -webkit-background-clip: text !important;
          -webkit-text-fill-color: transparent !important;
        }
        .naruto-root[data-theme="light"] [class*="text-emerald-"] {
          color: #047857 !important;
        }
        .naruto-root[data-theme="light"] [class*="text-amber-"] {
          color: #B45309 !important;
        }
        .naruto-root[data-theme="light"] [class*="text-sky-"] {
          color: #0369A1 !important;
        }
        .naruto-root[data-theme="light"] [class*="text-red-"] {
          color: #B91C1C !important;
        }
        .naruto-root[data-theme="light"] .bg-emerald-950\/40 {
          background-color: #ECFDF5 !important;
          border-color: #6EE7B7 !important;
        }
        .naruto-root[data-theme="light"] .bg-amber-950\/40 {
          background-color: #FFFBEB !important;
          border-color: #FCD34D !important;
        }
        .naruto-root[data-theme="light"] .bg-red-500\/15,
        .naruto-root[data-theme="light"] .bg-red-500\/20 {
          background-color: #FEF2F2 !important;
          border-color: #FCA5A5 !important;
        }
        /* Keep White Text Strictly on Solid Colored Buttons & Badges */
        .naruto-root[data-theme="light"] .flame-btn,
        .naruto-root[data-theme="light"] .flame-btn *,
        .naruto-root[data-theme="light"] .bg-emerald-600,
        .naruto-root[data-theme="light"] .bg-emerald-600 *,
        .naruto-root[data-theme="light"] .bg-red-600,
        .naruto-root[data-theme="light"] .bg-red-600 *,
        .naruto-root[data-theme="light"] .bg-sky-600,
        .naruto-root[data-theme="light"] .bg-sky-600 *,
        .naruto-root[data-theme="light"] [class*="bg-[#E84C14]"]:not([class*="bg-[#E84C14]/"]),
        .naruto-root[data-theme="light"] [class*="bg-[#E84C14]"]:not([class*="bg-[#E84C14]/"]) * {
          color: #FFFFFF !important;
        }
        .naruto-root[data-theme="light"] .border-\[\#3A2A1E\] {
          border-color: #DFD6CA !important;
        }
        .naruto-root[data-theme="light"] footer {
          background-color: rgba(255, 255, 255, 0.85);
          border-color: #DFD6CA !important;
        }

        @keyframes chakraPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(232,76,20,0.55), 0 0 28px rgba(246,184,25,0.3); transform: scale(1); }
          50% { box-shadow: 0 0 0 10px rgba(232,76,20,0), 0 0 42px rgba(246,184,25,0.55); transform: scale(1.03); }
        }
        @keyframes flameShimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        .naruto-bg {
          background-image:
            radial-gradient(ellipse 80% 45% at 50% -5%, rgba(232, 76, 20, 0.22), transparent 65%),
            radial-gradient(circle at 12% 35%, rgba(246, 184, 25, 0.08), transparent 45%),
            radial-gradient(circle at 88% 80%, rgba(232, 76, 20, 0.12), transparent 50%);
        }
        .flame-btn {
          background: linear-gradient(135deg, #E84C14 0%, #F46B18 55%, #F6B819 100%);
          background-size: 180% 180%;
          transition: background-position 0.35s ease, transform 0.18s ease, box-shadow 0.25s ease;
        }
        .flame-btn:hover {
          background-position: 100% 0%;
          transform: translateY(-2px);
          box-shadow: 0 10px 26px rgba(232, 76, 20, 0.42);
        }
        .flame-bar {
          background: linear-gradient(90deg, #E84C14, #F6B819, #E84C14);
          background-size: 200% 100%;
          animation: flameShimmer 2.5s linear infinite;
        }
        .logo-aura { animation: chakraPulse 2.8s ease-in-out infinite; }
        .fade-up { animation: fadeUp 0.4s ease-out both; }
        .float-slow { animation: floatSlow 3.6s ease-in-out infinite; }
        .fire-card {
          background: linear-gradient(180deg, #161817 0%, #111312 100%);
          border: 1px solid #3A2A1E;
          transition: transform 0.24s ease, border-color 0.24s ease, box-shadow 0.24s ease, background-color 0.4s ease;
        }
        .fire-card:hover {
          transform: translateY(-3px);
          border-color: #E84C14;
          box-shadow: 0 12px 30px rgba(232, 76, 20, 0.18);
        }
      `}</style>

      <NarutoJutsuCanvas theme={theme} enabled={true} />

      <div className="naruto-bg min-h-screen flex flex-col relative z-10">
        {/* TOP NAVIGATION BAR */}
        <header className="sticky top-0 z-40 border-b border-[#3A2A1E] bg-[#0B0C0C]/90 backdrop-blur-md transition-colors duration-400">
          <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="flex items-center gap-2.5 text-right group"
            >
              <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-[#E84C14] bg-[#F4ECDC] shrink-0 group-hover:scale-105 transition-transform shadow-lg shadow-orange-600/25">
                <img src={NARUTO_LOGO_SRC} alt="NARUTO Coaching" className="w-full h-full object-cover" />
              </div>
              <div>
                <div className="brand-title-text font-black text-base sm:text-lg tracking-wide text-transparent bg-clip-text bg-gradient-to-l from-[#F4ECDC] via-[#F6B819] to-[#E84C14]">
                  NARUTO COACHING
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[#B0A695]">
                  <span className={`w-2 h-2 rounded-full ${isSupabaseConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{isSupabaseConnected ? 'متصل بـ Supabase' : `${coachSettings.coach_name} • منصة التدريب الأونلاين`}</span>
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 relative">
              {/* Dark / Light Mode Toggle (Portfolio-Style) */}
              <button
                type="button"
                onClick={() => {
                  const next = theme === 'dark' ? 'light' : 'dark';
                  setTheme(next);
                  notify(next === 'light' ? '☀️ تم التبديل للوضع الفاتح (العادي)' : '🌙 تم التبديل للوضع الداكن (Dark Mode)');
                }}
                className="p-2 rounded-lg bg-[#171918] hover:bg-[#232624] border border-[#3A2A1E] text-[#F6B819] transition"
                title={theme === 'dark' ? 'التبديل للوضع الفاتح (العادي)' : 'التبديل للوضع الداكن'}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#E84C14]" />}
              </button>

              {/* Live Instant Coach Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifPanel(p => !p)}
                  className="relative p-2 rounded-lg bg-[#171918] hover:bg-[#232624] border border-[#3A2A1E] text-[#F4ECDC] transition"
                  title="التنبيهات اللحظية لكوتش عمار"
                >
                  <Bell className={`w-4 h-4 ${notifications.some(n => !n.is_read) ? 'text-[#F6B819]' : 'text-[#B0A695]'}`} />
                  {notifications.filter(n => !n.is_read).length > 0 && (
                    <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E84C14] text-white text-[10px] font-black flex items-center justify-center animate-pulse">
                      {notifications.filter(n => !n.is_read).length}
                    </span>
                  )}
                </button>

                {showNotifPanel && (
                  <div className="absolute left-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#161817] border border-[#E84C14]/60 shadow-2xl z-50 overflow-hidden fade-up">
                    <div className="px-4 py-3 border-b border-[#3A2A1E] flex items-center justify-between bg-[#111312]">
                      <span className="text-xs font-black text-[#F6B819] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[#E84C14]" /> تنبيهات الدفع اللحظية ({coachSettings.coach_name})
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))}
                        className="text-[11px] text-[#B0A695] hover:text-white"
                      >
                        تحديد الكل كمقروء
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#2A231C]">
                      {notifications.length === 0 ? (
                        <div className="p-5 text-center text-xs text-[#B0A695]">لا توجد تنبيهات حالياً</div>
                      ) : notifications.map(n => (
                        <div key={n.id} className={`p-3.5 space-y-1.5 ${n.is_read ? 'opacity-70' : 'bg-[#E84C14]/10'}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-white">{n.title}</span>
                            <span className="text-[10px] text-[#F6B819] shrink-0">{n.created_at}</span>
                          </div>
                          <p className="text-[11px] text-[#D6CCBC] leading-relaxed">{n.body}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, is_read: true } : item));
                              setCurrentUser({ id: 'coach-ammar', full_name: coachSettings.coach_name, email: COACH_EMAIL, role: 'coach' });
                              setCoachSection('approvals');
                              setView('coach');
                              setShowNotifPanel(false);
                            }}
                            className="mt-1 px-3 py-1 rounded-lg flame-btn text-white text-[11px] font-black"
                          >
                            فتح للمراجعة والقبول الفوري ←
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowSbModal(true)}
                className="px-2.5 py-2 rounded-lg text-xs font-bold bg-[#171918] hover:bg-[#232624] border border-[#3A2A1E] text-[#F4ECDC] inline-flex items-center gap-1.5 transition"
              >
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Supabase</span>
              </button>

              {view === 'landing' || view === 'login' || view === 'register' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setView('login')}
                    className="px-3 py-2 rounded-lg text-xs font-bold bg-[#171918] hover:bg-[#232624] border border-[#3A2A1E] text-[#F4ECDC] transition"
                  >
                    دخول المشتركين
                  </button>
                  <button
                    type="button"
                    onClick={() => startRegistration('3m')}
                    className="px-3.5 py-2 rounded-lg text-xs font-black text-white flame-btn"
                  >
                    اشترك الآن
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (view === 'coach') {
                        setCurrentUser(approvedClients[0] || clients[0]);
                        setView('client');
                      } else {
                        setCurrentUser({ id: 'coach-ammar', full_name: coachSettings.coach_name, email: COACH_EMAIL, role: 'coach' });
                        setView('coach');
                      }
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-bold bg-[#E84C14]/20 hover:bg-[#E84C14]/30 border border-[#E84C14]/50 text-[#F6B819] transition"
                  >
                    {view === 'coach' ? 'معاينة المتدرب' : 'لوحة كوتش عمار'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentUser(null); setView('landing'); }}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 inline-flex items-center gap-1 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">خروج</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* =============================================================== */}
        {/* VIEW 1: LANDING PAGE (SYSTEM + STATS + OFFERS + TRANSFORMATIONS) */}
        {/* =============================================================== */}
        {view === 'landing' && (
          <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 sm:py-12 space-y-16">
            {/* HERO SECTION */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center fade-up">
              <div className="lg:col-span-7 space-y-5 text-center lg:text-right">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E84C14]/20 border border-[#E84C14]/50 text-[#F6B819] text-xs font-extrabold">
                  <Flame className="w-4 h-4 text-[#E84C14]" />
                  <span>ONLINE COACHING WITH {coachSettings.coach_name}</span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-black leading-tight text-[#F4ECDC]">
                  مش مجرد نظام أكل وتمرين...
                  <span className="typed-gradient-text block mt-2 text-transparent bg-clip-text bg-gradient-to-l from-[#F6B819] to-[#E84C14] min-h-[2.6rem] sm:min-h-[3.5rem]">
                    <TypedHeadline strings={TYPED_GOALS} />
                  </span>
                </h1>

                <p className="text-sm sm:text-base text-[#B0A695] leading-relaxed max-w-2xl mx-auto lg:mx-0">
                  سواء هدفك خسارة الدهون، شد الجسم، التضخيم العضلي، أو التمرين بعد التكميم — معاك متابعة يومية وأسبوعية، فيديوهات شرح لكل تمرين، وسجل أوزان عشان تضمن نتيجة حقيقية وتعرف تحافظ عليها.
                </p>

                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => startRegistration('3m')}
                    className="px-7 py-3.5 rounded-xl text-white font-black text-sm sm:text-base flame-btn inline-flex items-center gap-2 shadow-xl shadow-orange-600/30"
                  >
                    <span>ابدأ رحلتك الآن (START)</span>
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentUser({ id: 'coach-ammar', full_name: coachSettings.coach_name, email: COACH_EMAIL, role: 'coach' });
                      setView('coach');
                    }}
                    className="px-5 py-3.5 rounded-xl bg-[#161817] hover:bg-[#222523] border border-[#3A2A1E] text-[#F4ECDC] font-bold text-sm inline-flex items-center gap-2 transition"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#F6B819]" />
                    <span>تجربة لوحة كوتش عمار</span>
                  </button>
                </div>

                {/* Live Coach Stats Strip (Editable Directly by Coach Ammar) */}
                <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg mx-auto lg:mx-0">
                  <div className="p-3 rounded-xl bg-[#141615] border border-[#3A2A1E] text-center">
                    <div className="text-xl sm:text-2xl font-black text-[#F6B819]">+{coachSettings.active_clients_count}</div>
                    <div className="text-[11px] text-[#B0A695] font-bold">متدرب نشط حالياً</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#141615] border border-[#3A2A1E] text-center">
                    <div className="text-xl sm:text-2xl font-black text-[#E84C14]">+{coachSettings.transformations_count}</div>
                    <div className="text-[11px] text-[#B0A695] font-bold">قصة تحول حقيقية</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#141615] border border-[#3A2A1E] text-center">
                    <div className="text-xl sm:text-2xl font-black text-emerald-400">{coachSettings.commitment_rate}</div>
                    <div className="text-[11px] text-[#B0A695] font-bold">التزام ومتابعة</div>
                  </div>
                </div>
              </div>

              {/* Hero Visual Card with 3D Tilt + Naruto Logo & Coach Quote */}
              <div className="lg:col-span-5 flex flex-col items-center">
                <TiltBox className="w-full max-w-sm">
                <div className="w-full p-6 rounded-3xl fire-card border-2 border-[#E84C14]/70 relative overflow-hidden shadow-2xl shadow-orange-950/40 float-slow">
                  <div className="absolute inset-x-0 top-0 h-1.5 flame-bar" />
                  <div className="w-40 h-40 mx-auto rounded-2xl overflow-hidden border-2 border-[#F6B819] bg-[#F4ECDC] logo-aura mb-4">
                    <img src={NARUTO_LOGO_SRC} alt="NARUTO Coaching Emblem" className="w-full h-full object-cover" />
                  </div>
                  <div className="text-center space-y-2">
                    <div className="inline-flex items-center gap-1 text-[#F6B819]">
                      {[1, 2, 3, 4, 5].map(i => <Star key={i} className="w-4 h-4 fill-[#F6B819]" />)}
                    </div>
                    <div className="text-xs font-black tracking-widest uppercase text-[#E84C14]">
                      100% COMMITMENT • REAL RESULTS
                    </div>
                    <blockquote className="text-sm text-[#F4ECDC] font-bold leading-relaxed bg-[#0E100F] p-3.5 rounded-xl border border-[#3A2A1E] mt-2">
                      «هدفي مش إنك تمشي على الدايت وخلاص... هدفي إننا نوصل للنتيجة ونخليك تعرف تحافظ عليها.»
                    </blockquote>
                    <div className="text-[11px] font-extrabold text-[#B0A695] tracking-wider pt-1">
                      FOCUS • DISCIPLINE • TRANSFORMATION
                    </div>
                  </div>
                </div>
                </TiltBox>
              </div>
            </section>

            {/* 6 SYSTEM FEATURES (FROM naruto system.jpg) */}
            <RevealSection>
            <section className="space-y-6">
              <div className="text-center space-y-2">
                <span className="text-xs font-black text-[#E84C14] tracking-widest uppercase">ماذا ستحصل عليه؟</span>
                <h2 className="text-2xl sm:text-3xl font-black text-[#F4ECDC]">نظام المتابعة الأونلاين مع {coachSettings.coach_name}</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {SYSTEM_FEATURES.map((feat) => {
                  const IconComp = feat.icon;
                  return (
                    <div key={feat.id} className="fire-card rounded-2xl p-5 flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-[#E84C14]/15 border-2 border-[#E84C14] flex items-center justify-center shrink-0 shadow-md shadow-orange-600/20">
                        <IconComp className="w-6 h-6 text-[#F6B819]" />
                      </div>
                      <div>
                        <h3 className="font-black text-base text-[#F6B819] mb-1">{feat.title}</h3>
                        <p className="text-xs sm:text-sm text-[#B0A695] leading-relaxed">{feat.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            </RevealSection>

            {/* PRICING & OFFERS SECTION (FROM naruto offer 1.jpeg) */}
            <RevealSection>
            <section className="space-y-6">
              <div className="text-center space-y-2">
                <span className="inline-block px-3 py-1 rounded-full bg-[#E84C14] text-white text-xs font-black">عرض لفترة محدودة!</span>
                <h2 className="text-2xl sm:text-3xl font-black text-[#F4ECDC]">
                  اختر الفترة المناسبة <span className="text-[#F6B819]">وابدأ رحلتك للتغيير!</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#B0A695]">خطة تدريبية + نظام غذائي + متابعة مستمرة + دعم كامل</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
                {PACKAGES.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`rounded-3xl p-6 flex flex-col justify-between relative overflow-hidden transition-transform duration-300 hover:-translate-y-1.5 ${
                      pkg.highlight
                        ? 'highlight-offer-card bg-gradient-to-b from-[#23150E] to-[#121312] border-2 border-[#F6B819] shadow-2xl shadow-orange-600/25'
                        : 'fire-card'
                    }`}
                  >
                    {pkg.highlight && <div className="absolute inset-x-0 top-0 h-1.5 flame-bar" />}
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="px-3 py-1 rounded-lg bg-[#E84C14] text-white font-black text-sm">{pkg.duration}</span>
                        <span className="text-xs font-extrabold text-[#F6B819]">{pkg.badge}</span>
                      </div>
                      <div className="flex items-baseline gap-1.5 my-4">
                        <span className="text-4xl sm:text-5xl font-black text-[#F4ECDC]">{pkg.price}</span>
                        <span className="text-base font-extrabold text-[#E84C14]">جنيه</span>
                      </div>
                      <ul className="space-y-2.5 my-5 border-t border-[#3A2A1E] pt-4">
                        {pkg.perks.map((perk, idx) => (
                          <li key={idx} className="flex items-center gap-2 text-xs sm:text-sm text-[#D6CCBC]">
                            <CheckCircle2 className="w-4 h-4 text-[#F6B819] shrink-0" />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => startRegistration(pkg.id)}
                      className={`w-full py-3 rounded-xl font-black text-sm transition ${
                        pkg.highlight
                          ? 'flame-btn text-white'
                          : 'bg-[#222523] hover:bg-[#E84C14] text-[#F4ECDC] border border-[#3A2A1E]'
                      }`}
                    >
                      اشترك في باقة {pkg.duration}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            </RevealSection>

            {/* TRANSFORMATIONS GALLERY */}
            <RevealSection>
            <section className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="text-xs font-black text-[#E84C14] tracking-widest uppercase">نتائج حقيقية تستمر</span>
                  <h2 className="text-2xl sm:text-3xl font-black text-[#F4ECDC] mt-1">تحولات أبطال NARUTO Coaching 🔥</h2>
                </div>
                <span className="text-xs text-[#B0A695]">يضيف كوتش عمار التحولات الجديدة مباشرة من لوحته</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {transformations.map((tr) => (
                  <div key={tr.id} className="fire-card rounded-2xl overflow-hidden flex flex-col">
                    {tr.image_url ? (
                      <div className="h-48 w-full bg-[#0E100F] overflow-hidden">
                        <img src={tr.image_url} alt={tr.client_label} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="trans-banner-box h-36 bg-gradient-to-br from-[#28150C] via-[#171918] to-[#0E100F] p-5 flex items-center justify-between border-b border-[#3A2A1E]">
                        <div className="text-center flex-1">
                          <div className="text-[11px] text-[#B0A695]">قبل</div>
                          <div className="text-2xl font-black text-[#B0A695]">{tr.weight_before} كجم</div>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-[#E84C14]/20 border border-[#E84C14] flex items-center justify-center text-[#F6B819] shrink-0">
                          <ArrowLeft className="w-5 h-5" />
                        </div>
                        <div className="text-center flex-1">
                          <div className="text-[11px] text-emerald-400 font-bold">بعد ({tr.duration})</div>
                          <div className="text-2xl font-black text-[#F6B819]">{tr.weight_after} كجم</div>
                        </div>
                      </div>
                    )}
                    <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-black text-sm text-[#F4ECDC]">{tr.client_label}</span>
                          <span className="px-2 py-0.5 rounded-md bg-[#E84C14]/20 text-[#F6B819] text-[10px] font-bold">{tr.tag || tr.duration}</span>
                        </div>
                        <p className="text-xs text-[#B0A695] leading-relaxed">{tr.result_summary}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            </RevealSection>
          </main>
        )}

        {/* =============================================================== */}
        {/* VIEW 2: LOGIN SCREEN */}
        {/* =============================================================== */}
        {view === 'login' && (
          <main className="flex-1 max-w-md mx-auto w-full px-4 py-10 fade-up">
            <div className="fire-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1.5 flame-bar" />
              <div className="text-center mb-6">
                <div className="w-20 h-20 mx-auto mb-3 rounded-2xl overflow-hidden border-2 border-[#F6B819] bg-[#F4ECDC] logo-aura">
                  <img src={NARUTO_LOGO_SRC} alt="NARUTO" className="w-full h-full object-cover" />
                </div>
                <h1 className="text-2xl font-black text-[#F4ECDC]">تسجيل دخول المشتركين</h1>
                <p className="text-xs text-[#B0A695] mt-1">الدخول متاح فقط للحسابات المفعّلة بعد تأكيد الدفع</p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#D6CCBC] mb-1">البريد الإلكتروني</label>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={loginEmail}
                    onChange={e => setLoginEmail(e.target.value)}
                    placeholder="rahma@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm focus:outline-none focus:border-[#E84C14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#D6CCBC] mb-1">كلمة المرور</label>
                  <input
                    type="password"
                    required
                    dir="ltr"
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm focus:outline-none focus:border-[#E84C14]"
                  />
                </div>
                {loginError && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs">{loginError}</div>
                )}
                <button type="submit" className="w-full py-3 rounded-xl flame-btn text-white font-black text-sm">
                  دخول للوحة المتابعة
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-[#3A2A1E] space-y-2.5">
                <div className="text-xs text-[#B0A695] text-center">دخول سريع للتجربة:</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => { setCurrentUser(approvedClients[0]); setView('client'); }}
                    className="py-2.5 px-3 rounded-xl bg-[#1D201E] hover:bg-[#272B28] border border-[#3A2A1E] text-xs font-bold text-[#F4ECDC]"
                  >
                    متدرب مفعّل (رحمة)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentUser({ id: 'coach-ammar', full_name: coachSettings.coach_name, email: COACH_EMAIL, role: 'coach' }); setView('coach'); }}
                    className="py-2.5 px-3 rounded-xl bg-[#1D201E] hover:bg-[#272B28] border border-[#3A2A1E] text-xs font-bold text-[#F6B819]"
                  >
                    كوتش عمار (الإدارة)
                  </button>
                </div>
              </div>
            </div>
          </main>
        )}

        {/* =============================================================== */}
        {/* VIEW 3: MULTI-STEP REGISTRATION + 42-Q INTAKE FORM + PAYMENT GATE */}
        {/* =============================================================== */}
        {view === 'register' && (
          <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-8 fade-up">
            <div className="fire-card rounded-3xl p-5 sm:p-8 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1.5 flame-bar" />

              {/* Wizard Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#3A2A1E]">
                <div>
                  <span className="text-xs font-black text-[#E84C14]">استمارة الاشتراك وبيانات العميل</span>
                  <h1 className="text-xl sm:text-2xl font-black text-[#F4ECDC] mt-0.5">
                    الخطوة {regStep} من 5 — {
                      regStep === 1 ? 'الباقة والبيانات الأساسية' :
                      regStep === 2 ? 'الحالة الصحية والتكميم' :
                      regStep === 3 ? 'التمرين والأدوات المتاحة' :
                      regStep === 4 ? 'التغذية ونمط الحياة والمقاسات' :
                      'الدفع وتأكيد الاشتراك'
                    }
                  </h1>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#E84C14]/20 border border-[#E84C14]/50 text-xs font-black text-[#F6B819]">
                  باقة {selectedPackage.duration} • {selectedPackage.price} ج
                </div>
              </div>

              {/* Step Progress Bar */}
              <div className="grid grid-cols-5 gap-1.5 my-5">
                {[1, 2, 3, 4, 5].map(step => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setRegStep(step)}
                    className={`h-2 rounded-full transition-all ${step <= regStep ? 'flame-bar' : 'bg-[#262927]'}`}
                    title={`الخطوة ${step}`}
                  />
                ))}
              </div>

              <form onSubmit={handleSubmitRegistration} className="space-y-5">
                {/* STEP 1: Package + Account + Section 1 (Basic Info 1-6) */}
                {regStep === 1 && (
                  <div className="space-y-4 fade-up">
                    <div className="grid grid-cols-3 gap-2">
                      {PACKAGES.map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setRegForm(prev => ({ ...prev, package_id: p.id }))}
                          className={`p-3 rounded-xl border text-center transition ${
                            regForm.package_id === p.id
                              ? 'bg-[#E84C14]/20 border-[#F6B819] text-white'
                              : 'bg-[#0D0E0E] border-[#3A2A1E] text-[#B0A695]'
                          }`}
                        >
                          <div className="font-black text-xs sm:text-sm">{p.duration}</div>
                          <div className="font-black text-base sm:text-lg text-[#F6B819]">{p.price} ج</div>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#D6CCBC] mb-1">1. الاسم الكامل *</label>
                        <input type="text" required value={regForm.full_name} onChange={e => setRegForm({ ...regForm, full_name: e.target.value })} placeholder="الاسم ثلاثي" className="w-full px-3 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#D6CCBC] mb-1">رقم الواتساب *</label>
                        <input type="tel" required value={regForm.phone} onChange={e => setRegForm({ ...regForm, phone: e.target.value })} placeholder="010XXXXXXXX" dir="ltr" className="w-full px-3 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#D6CCBC] mb-1">البريد الإلكتروني (للدخول لاحقاً) *</label>
                        <input type="email" required value={regForm.email} onChange={e => setRegForm({ ...regForm, email: e.target.value })} placeholder="name@example.com" dir="ltr" className="w-full px-3 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#D6CCBC] mb-1">كلمة المرور *</label>
                        <input type="password" required minLength={6} value={regForm.password} onChange={e => setRegForm({ ...regForm, password: e.target.value })} placeholder="6 أحرف على الأقل" dir="ltr" className="w-full px-3 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#3A2A1E]">
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">2. السن</label>
                        <input type="number" value={regForm.age} onChange={e => setRegForm({ ...regForm, age: e.target.value })} placeholder="25" className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">3. الطول (سم)</label>
                        <input type="number" value={regForm.height} onChange={e => setRegForm({ ...regForm, height: e.target.value })} placeholder="170" className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">4. الوزن الحالي (كجم)</label>
                        <input type="number" step="0.1" value={regForm.current_weight} onChange={e => setRegForm({ ...regForm, current_weight: e.target.value })} placeholder="75" className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">5. الوزن المستهدف</label>
                        <input type="number" step="0.1" value={regForm.target_weight} onChange={e => setRegForm({ ...regForm, target_weight: e.target.value })} placeholder="65" className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#D6CCBC] mb-1">6. الهدف الأساسي</label>
                      <select value={regForm.goal} onChange={e => setRegForm({ ...regForm, goal: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm">
                        <option value="خسارة دهون">خسارة دهون</option>
                        <option value="شد الجسم">شد الجسم</option>
                        <option value="تحسين اللياقة">تحسين اللياقة</option>
                        <option value="زيادة عضل">زيادة عضل</option>
                        <option value="خسارة دهون وشد الجسم">خسارة دهون وشد الجسم</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* STEP 2: Section 2 (Health 7-11) & Section 3 (Gastric Sleeve 12-18) */}
                {regStep === 2 && (
                  <div className="space-y-4 fade-up">
                    <div className="flex items-center gap-2 text-[#F6B819] font-black text-sm">
                      <HeartPulse className="w-4 h-4 text-[#E84C14]" />
                      <span>2. الحالة الصحية</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">7. هل عندك أي أمراض مزمنة أو مشاكل صحية حالياً؟</label>
                        <input type="text" value={regForm.chronic_diseases} onChange={e => setRegForm({ ...regForm, chronic_diseases: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">8. هل بتاخد أي أدوية حالياً؟ (الاسم والجرعة)</label>
                        <input type="text" value={regForm.medications} onChange={e => setRegForm({ ...regForm, medications: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">9. هل عندك ضغط، سكر، مشاكل قلب، عظام أو مفاصل؟</label>
                        <input type="text" value={regForm.heart_bp_sugar} onChange={e => setRegForm({ ...regForm, heart_bp_sugar: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">10. هل عندك أي إصابات أو أماكن بتوجعك؟</label>
                        <input type="text" value={regForm.injuries} onChange={e => setRegForm({ ...regForm, injuries: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-[#B0A695] mb-1">11. هل في أي حركة أو مجهود الدكتور منعك منه؟</label>
                        <input type="text" value={regForm.doctor_restrictions} onChange={e => setRegForm({ ...regForm, doctor_restrictions: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                    </div>

                    {/* Section 3: Gastric Sleeve Toggle */}
                    <div className="p-4 rounded-2xl bg-[#0D0E0E] border border-[#3A2A1E] space-y-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm font-black text-[#F6B819]">3. هل أجريت عملية تكميم؟ (مهم جداً)</span>
                        <input
                          type="checkbox"
                          checked={regForm.has_sleeve}
                          onChange={e => setRegForm({ ...regForm, has_sleeve: e.target.checked })}
                          className="w-5 h-5 accent-[#E84C14]"
                        />
                      </label>

                      {regForm.has_sleeve && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#3A2A1E]">
                          <input type="text" placeholder="12. عملت العملية إمتى بالظبط؟" value={regForm.sleeve_date} onChange={e => setRegForm({ ...regForm, sleeve_date: e.target.value })} className="px-3 py-2 rounded-xl bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                          <input type="text" placeholder="13. الوزن قبل وبعد العملية" value={regForm.sleeve_weight_change} onChange={e => setRegForm({ ...regForm, sleeve_weight_change: e.target.value })} className="px-3 py-2 rounded-xl bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                          <input type="text" placeholder="14. هل حصلت مضاعفات؟" value={regForm.sleeve_complications} onChange={e => setRegForm({ ...regForm, sleeve_complications: e.target.value })} className="px-3 py-2 rounded-xl bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                          <input type="text" placeholder="15. الفيتامينات والمعادن الحالية" value={regForm.sleeve_vitamins} onChange={e => setRegForm({ ...regForm, sleeve_vitamins: e.target.value })} className="px-3 py-2 rounded-xl bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                          <input type="text" placeholder="16. تاريخ آخر تحاليل ونتائجها" value={regForm.sleeve_last_labs} onChange={e => setRegForm({ ...regForm, sleeve_last_labs: e.target.value })} className="px-3 py-2 rounded-xl bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                          <input type="text" placeholder="17. دوخة / ضعف / ارتجاع / عدم تحمل أكل؟" value={regForm.sleeve_symptoms} onChange={e => setRegForm({ ...regForm, sleeve_symptoms: e.target.value })} className="px-3 py-2 rounded-xl bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                          <input type="text" placeholder="18. أطعمة ممنوعة أو كميات محددة من الدكتور؟" value={regForm.sleeve_food_limits} onChange={e => setRegForm({ ...regForm, sleeve_food_limits: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* STEP 3: Section 4 (Training 19-25) */}
                {regStep === 3 && (
                  <div className="space-y-4 fade-up">
                    <div className="flex items-center gap-2 text-[#F6B819] font-black text-sm">
                      <Dumbbell className="w-4 h-4 text-[#E84C14]" />
                      <span>4. تفاصيل التمرين (في الجيم أو البيت)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">19. هل الدكتور سامح لك بالتمرين حالياً؟</label>
                        <input type="text" value={regForm.doctor_allows_training} onChange={e => setRegForm({ ...regForm, doctor_allows_training: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">20. الأدوات المتاحة (جيم / دمبلز / مقاومات / مات / مشاية)</label>
                        <input type="text" value={regForm.home_equipment} onChange={e => setRegForm({ ...regForm, home_equipment: e.target.value })} placeholder="مثال: اشتراك جيم أو دمبلز بالبيت" className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">21. تقدر تتمرن كام يوم في الأسبوع؟</label>
                        <input type="text" value={regForm.days_per_week} onChange={e => setRegForm({ ...regForm, days_per_week: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">22. تقدر تتمرن كام دقيقة في المرة؟</label>
                        <input type="text" value={regForm.minutes_per_session} onChange={e => setRegForm({ ...regForm, minutes_per_session: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">23. مستوى نشاطك حالياً</label>
                        <input type="text" value={regForm.activity_level} onChange={e => setRegForm({ ...regForm, activity_level: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#B0A695] mb-1">24. هل بتطلع السلم وتمشي بشكل طبيعي؟</label>
                        <input type="text" value={regForm.stairs_mobility} onChange={e => setRegForm({ ...regForm, stairs_mobility: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-[#B0A695] mb-1">25. هل في تمارين أو حركات بتوجعك أو صعبة عليك؟</label>
                        <input type="text" value={regForm.painful_moves} onChange={e => setRegForm({ ...regForm, painful_moves: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 4: Section 5 (Nutrition 26-32), Section 6 (Lifestyle 33-36), Section 7 (Measurements 37-42) */}
                {regStep === 4 && (
                  <div className="space-y-4 fade-up">
                    <div className="flex items-center gap-2 text-[#F6B819] font-black text-sm">
                      <Utensils className="w-4 h-4 text-[#E84C14]" />
                      <span>5. التغذية و6. نمط الحياة</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input type="text" placeholder="26. كام وجبة يومياً حالياً؟" value={regForm.meals_per_day} onChange={e => setRegForm({ ...regForm, meals_per_day: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" placeholder="27. الأكلات اللي بتحبها واللي مش بتحبها" value={regForm.liked_disliked_foods} onChange={e => setRegForm({ ...regForm, liked_disliked_foods: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" placeholder="29. بتشرب كام لتر مياه يومياً؟" value={regForm.water_intake} onChange={e => setRegForm({ ...regForm, water_intake: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" placeholder="30. قهوة / شاي / مشروبات غازية؟" value={regForm.caffeine_soda} onChange={e => setRegForm({ ...regForm, caffeine_soda: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" placeholder="31. مشاكل مع الحلويات أو أكل بالليل؟" value={regForm.night_sweets} onChange={e => setRegForm({ ...regForm, night_sweets: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" placeholder="32. هل عندك ميزان مطبخ؟" value={regForm.has_food_scale} onChange={e => setRegForm({ ...regForm, has_food_scale: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" placeholder="33. طبيعة يومك (حركة ولا قعدة)؟" value={regForm.day_nature} onChange={e => setRegForm({ ...regForm, day_nature: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" placeholder="34-36. ساعات النوم ومستوى التوتر (1-10)" value={regForm.sleep_hours} onChange={e => setRegForm({ ...regForm, sleep_hours: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                    </div>

                    <div className="pt-3 border-t border-[#3A2A1E] space-y-2">
                      <div className="flex items-center gap-2 text-[#F6B819] font-black text-sm">
                        <Ruler className="w-4 h-4 text-[#E84C14]" />
                        <span>7. المقاسات للمتابعة (سم)</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <input type="number" placeholder="38. الخصر (سم)" value={regForm.waist_cm} onChange={e => setRegForm({ ...regForm, waist_cm: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                        <input type="number" placeholder="39. البطن (سم)" value={regForm.belly_cm} onChange={e => setRegForm({ ...regForm, belly_cm: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                        <input type="number" placeholder="40. الأرداف (سم)" value={regForm.hips_cm} onChange={e => setRegForm({ ...regForm, hips_cm: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                        <input type="number" placeholder="41. الفخذ (سم)" value={regForm.thigh_cm} onChange={e => setRegForm({ ...regForm, thigh_cm: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 5: PAYMENT GATE (REQUIRED BEFORE ACCOUNT ACTIVATION) */}
                {regStep === 5 && (
                  <div className="space-y-4 fade-up">
                    <div className="payment-banner-box p-4 rounded-2xl bg-gradient-to-l from-[#2A140B] to-[#141615] border border-[#E84C14] space-y-2.5">
                      <div className="flex items-center gap-2 text-[#F6B819] font-black text-sm">
                        <CreditCard className="w-5 h-5 text-[#E84C14]" />
                        <span>خطوة أخيرة: تحويل قيمة الاشتراك لتفعيل حسابك</span>
                      </div>
                      <p className="text-xs text-[#D6CCBC] leading-relaxed">
                        قيمة الباقة المختارة (<b>{selectedPackage.duration}</b>): <b className="text-[#F6B819] text-sm">{selectedPackage.price} جنيه</b>.
                        لن يتم تفعيل حسابك أو فتح لوحة التمارين إلا بعد مراجعة وتأكيد التحويل من {coachSettings.coach_name}.
                      </p>

                      <div className="pt-1">
                        <div className="p-4 rounded-xl bg-[#0D0E0E] border-2 border-red-500/60 flex items-center justify-between gap-3">
                          <div>
                            <div className="inline-flex items-center gap-1.5 text-xs font-black text-red-400 mb-0.5">
                              <span>🔴 الدفع عن طريق فودافون كاش فقط (Vodafone Cash)</span>
                            </div>
                            <div className="font-black text-lg sm:text-xl text-white tracking-wider" dir="ltr">{coachSettings.vodafone_cash}</div>
                          </div>
                          <button type="button" onClick={() => { copyText(coachSettings.vodafone_cash); notify('تم نسخ رقم فودافون كاش'); }} className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs inline-flex items-center gap-1.5 transition shrink-0">
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ الرقم</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#D6CCBC] mb-1">رقم محفظة فودافون كاش المحوّل منها *</label>
                      <input type="tel" required value={regForm.payment_sender_number} onChange={e => setRegForm({ ...regForm, payment_sender_number: e.target.value, payment_method: 'فودافون كاش' })} placeholder="010XXXXXXXX" dir="ltr" className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#D6CCBC] mb-1">ارفع صورة إيصال التحويل (Screenshot)</label>
                      <label className="flex items-center justify-center gap-2 p-4 rounded-xl bg-[#0D0E0E] border-2 border-dashed border-[#3A2A1E] hover:border-[#E84C14] cursor-pointer transition text-xs text-[#B0A695]">
                        <Upload className="w-4 h-4 text-[#F6B819]" />
                        <span>{regForm.payment_receipt_preview ? 'تم إرفاق الإيصال ✓ (اضغط للتغيير)' : 'اضغط لاختيار صورة إيصال التحويل'}</span>
                        <input type="file" accept="image/*" onChange={handleReceiptUpload} className="hidden" />
                      </label>
                      {isAnalyzingReceipt && (
                        <div className="mt-2 p-2.5 rounded-xl bg-[#0D0E0E] border border-[#F6B819]/40 text-xs text-[#F6B819] text-center font-bold">
                          ⏳ جاري فحص وتحليل صورة الإيصال تلقائياً...
                        </div>
                      )}
                      {regForm.receipt_analysis && !isAnalyzingReceipt && (
                        <div className={`mt-2 p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                          regForm.receipt_analysis.status === 'verified'
                            ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                            : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                        }`}>
                          <span className="font-bold flex items-center gap-1.5">
                            {regForm.receipt_analysis.status === 'verified' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <ShieldAlert className="w-4 h-4 text-amber-400" />}
                            <span>{regForm.receipt_analysis.summary}</span>
                          </span>
                          <span className="text-[11px] opacity-80" dir="ltr">{regForm.receipt_analysis.dimensions} • {regForm.receipt_analysis.sizeKb} KB</span>
                        </div>
                      )}
                      {regForm.payment_receipt_preview && (
                        <img src={regForm.payment_receipt_preview} alt="إيصال التحويل" className="mt-2 max-h-40 rounded-xl border border-[#3A2A1E] mx-auto" />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs text-[#B0A695] mb-1">ملاحظة إضافية أو رقم العملية (اختياري)</label>
                      <input type="text" value={regForm.payment_receipt_note} onChange={e => setRegForm({ ...regForm, payment_receipt_note: e.target.value })} placeholder="مثال: تم التحويل الساعة 5 مساءً" className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                    </div>
                  </div>
                )}

                {/* Wizard Footer Buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-[#3A2A1E]">
                  {regStep > 1 ? (
                    <button type="button" onClick={() => setRegStep(s => s - 1)} className="px-4 py-2.5 rounded-xl bg-[#1D201E] hover:bg-[#282C29] border border-[#3A2A1E] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5">
                      <ArrowRight className="w-4 h-4" />
                      <span>السابق</span>
                    </button>
                  ) : (
                    <button type="button" onClick={() => setView('landing')} className="px-4 py-2.5 rounded-xl text-xs text-[#B0A695] hover:text-white">
                      رجوع للرئيسية
                    </button>
                  )}

                  {regStep < 5 ? (
                    <button type="button" onClick={() => setRegStep(s => s + 1)} className="px-6 py-2.5 rounded-xl flame-btn text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5">
                      <span>التالي</span>
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  ) : (
                    <button type="submit" className="px-6 py-3 rounded-xl flame-btn text-white font-black text-sm inline-flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>إرسال الاستمارة وإيصال الدفع</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          </main>
        )}

        {/* =============================================================== */}
        {/* VIEW 4: PENDING PAYMENT APPROVAL SCREEN (GATE LOCKED) */}
        {/* =============================================================== */}
        {view === 'pending' && currentUser && (
          <main className="flex-1 max-w-lg mx-auto w-full px-4 py-12 fade-up">
            <div className="fire-card rounded-3xl p-7 text-center space-y-4 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1.5 flame-bar" />
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E84C14]/20 border border-[#E84C14] flex items-center justify-center">
                <Lock className="w-8 h-8 text-[#F6B819]" />
              </div>
              <h1 className="text-2xl font-black text-[#F4ECDC]">طلبك قيد مراجعة الدفع ⏳</h1>
              <p className="text-sm text-[#B0A695] leading-relaxed">
                أهلاً يا <b className="text-white">{currentUser.full_name}</b>! تم استلام استمارتك الكاملة وإيصال تحويل باقة <b className="text-[#F6B819]">{currentUser.package_name} ({currentUser.package_price} ج)</b>.
                بمجرد ما يراجع <b>{coachSettings.coach_name}</b> التحويل ويضغط تأكيد، هيتفعّل حسابك وتفتحلك لوحة التمارين والدايت فوراً!
              </p>
              <div className="pt-3 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentUser({ id: 'coach-ammar', full_name: coachSettings.coach_name, email: COACH_EMAIL, role: 'coach' });
                    setCoachSection('approvals');
                    setView('coach');
                  }}
                  className="px-5 py-2.5 rounded-xl flame-btn text-white font-black text-xs"
                >
                  افتح لوحة كوتش عمار لتأكيد الدفع الآن (للتجربة)
                </button>
                <button type="button" onClick={() => setView('landing')} className="px-4 py-2.5 rounded-xl bg-[#1D201E] border border-[#3A2A1E] text-xs font-bold">
                  العودة للرئيسية
                </button>
              </div>
            </div>
          </main>
        )}

        {/* =============================================================== */}
        {/* VIEW 5: CLIENT DASHBOARD (ONLY AFTER PAYMENT APPROVED) */}
        {/* =============================================================== */}
        {view === 'client' && activeClientProfile && (() => {
          const myWorkouts = workouts.filter(w => w.client_id === activeClientProfile.id);
          const filteredW = selectedDay === 'الكل' ? myWorkouts : myWorkouts.filter(w => w.day_name === selectedDay);
          const pendingW = filteredW.filter(w => !w.is_completed);
          const doneW = filteredW.filter(w => w.is_completed);
          const myMeals = meals.filter(m => m.client_id === activeClientProfile.id);
          const myWeights = weightLogs.filter(wl => wl.client_id === activeClientProfile.id);
          const myMessages = messages.filter(m => m.client_id === activeClientProfile.id);

          const totalCals = myMeals.reduce((s, m) => s + (Number(m.calories) || 0), 0);
          const totalProtein = myMeals.reduce((s, m) => s + (Number(m.protein) || 0), 0);

          const renderClientWorkoutCard = (w) => {
            const embed = getYouTubeEmbedUrl(w.video_url);
            const logs = workoutLogs.filter(l => l.workout_id === w.id && l.client_id === activeClientProfile.id);
            const pr = logs.length ? Math.max(...logs.map(l => Number(l.weight_kg) || 0)) : 0;
            const draft = wLogDrafts[w.id] || {
              weight_kg: logs[0]?.weight_kg ?? '',
              sets_done: logs[0]?.sets_done ?? '4',
              reps_done: logs[0]?.reps_done ?? '',
              equipment_note: ''
            };

            return (
              <div key={w.id} className={`p-4 rounded-2xl bg-[#0D0E0E] border ${w.is_completed ? 'border-emerald-500/40' : 'border-[#3A2A1E]'} space-y-3`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded bg-[#E84C14]/20 text-[#F6B819] text-[11px] font-bold mb-1">{w.day_name}</span>
                    <h4 className={`font-black text-sm sm:text-base ${w.is_completed ? 'line-through text-[#B0A695]' : 'text-white'}`}>{w.title}</h4>
                    <div className="text-xs text-[#D6CCBC]">{w.sets_reps}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setChatCategory('تمرين');
                        setChatRelated(w.title);
                        document.getElementById('client-chat-box')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#1D201E] hover:bg-[#282C29] border border-[#3A2A1E] text-[#F6B819] text-xs font-bold"
                    >
                      💬 ملاحظة
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWorkoutDone(w.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black inline-flex items-center gap-1 ${
                        w.is_completed ? 'bg-emerald-600 text-white' : 'flame-btn text-white'
                      }`}
                    >
                      {w.is_completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                      <span>{w.is_completed ? 'تم التمرين' : 'تحديد كمنجز'}</span>
                    </button>
                  </div>
                </div>

                {embed && (
                  <div className="relative pb-[56.25%] h-0 overflow-hidden rounded-xl bg-black">
                    <iframe src={embed} title={w.title} allowFullScreen className="absolute inset-0 w-full h-full border-0" />
                  </div>
                )}

                {w.notes && <p className="text-xs text-[#B0A695]">📝 {w.notes}</p>}

                {/* Persistent Weight & Reps Log */}
                <div className="pt-3 border-t border-[#2A231C] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-sky-300 flex items-center gap-1">
                      <Dumbbell className="w-3.5 h-3.5" /> سجل أوزانك وعدّاتك
                    </span>
                    {pr > 0 && <span className="px-2 py-0.5 rounded-full bg-[#F6B819]/20 text-[#F6B819] font-black text-[11px]">🏆 PR: {pr} كجم</span>}
                  </div>
                  {logs.slice(0, 4).map((lg, idx) => (
                    <div key={lg.id} className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs bg-[#161817] border ${idx === 0 ? 'border-sky-500/40' : 'border-[#2A231C]'}`}>
                      <div>
                        <b className="text-white">{lg.weight_kg} كجم</b> • {lg.sets_done}×{lg.reps_done} {lg.equipment_note && <span className="text-[#B0A695]">({lg.equipment_note})</span>}
                      </div>
                      <span className="text-[10px] text-[#B0A695]">{lg.logged_at}</span>
                    </div>
                  ))}

                  <form onSubmit={(e) => handleAddWorkoutLog(e, w.id)} className="grid grid-cols-2 sm:grid-cols-12 gap-1.5 pt-1">
                    <input type="number" step="0.5" placeholder="الوزن كجم" value={draft.weight_kg} onChange={e => setWLogDrafts(p => ({ ...p, [w.id]: { ...draft, weight_kg: e.target.value } }))} className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" required />
                    <input type="number" placeholder="مجموعات" value={draft.sets_done} onChange={e => setWLogDrafts(p => ({ ...p, [w.id]: { ...draft, sets_done: e.target.value } }))} className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" required />
                    <input type="text" placeholder="العدّات" value={draft.reps_done} onChange={e => setWLogDrafts(p => ({ ...p, [w.id]: { ...draft, reps_done: e.target.value } }))} className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" required />
                    <input type="text" placeholder="دمبلز/بار/ملاحظة" value={draft.equipment_note} onChange={e => setWLogDrafts(p => ({ ...p, [w.id]: { ...draft, equipment_note: e.target.value } }))} className="col-span-2 sm:col-span-4 px-2 py-1.5 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                    <button type="submit" className="col-span-2 sm:col-span-12 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs transition">+ حفظ الوزن والعدّات الجديدة</button>
                  </form>
                </div>
              </div>
            );
          };

          return (
            <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 space-y-6 fade-up">
              {/* Welcome Header */}
              <div className="fire-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-1 flame-bar" />
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold mb-1">✓ اشتراك مفعّل ({activeClientProfile.package_name || 'نشط'})</span>
                  <h1 className="text-xl sm:text-2xl font-black text-white">أهلاً يا بطل، <span className="text-[#F6B819]">{activeClientProfile.full_name}</span> 🔥</h1>
                  <p className="text-xs sm:text-sm text-[#B0A695]">الهدف: {activeClientProfile.goal}</p>
                </div>
                <div className="flex items-center gap-4 bg-[#0D0E0E] px-4 py-2.5 rounded-xl border border-[#3A2A1E]">
                  <div>
                    <div className="text-[11px] text-[#B0A695]">الحالي</div>
                    <div className="text-lg font-black text-white">{activeClientProfile.current_weight} كجم</div>
                  </div>
                  <div className="h-7 w-px bg-[#3A2A1E]" />
                  <div>
                    <div className="text-[11px] text-emerald-400">المستهدف</div>
                    <div className="text-lg font-black text-emerald-400">{activeClientProfile.target_weight} كجم</div>
                  </div>
                </div>
              </div>

              {/* KPI Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="fire-card rounded-xl p-4">
                  <div className="text-xs text-[#B0A695]">التمارين المنجزة</div>
                  <div className="text-2xl font-black text-[#F6B819]">{myWorkouts.filter(w => w.is_completed).length} / {myWorkouts.length}</div>
                </div>
                <div className="fire-card rounded-xl p-4">
                  <div className="text-xs text-[#B0A695]">وجبات اليوم</div>
                  <div className="text-2xl font-black text-emerald-400">{myMeals.filter(m => m.is_completed).length} / {myMeals.length}</div>
                </div>
                <div className="fire-card rounded-xl p-4">
                  <div className="text-xs text-[#B0A695]">إجمالي السعرات</div>
                  <div className="text-2xl font-black text-white">{totalCals} سعرة</div>
                </div>
                <div className="fire-card rounded-xl p-4">
                  <div className="text-xs text-[#B0A695]">إجمالي البروتين</div>
                  <div className="text-2xl font-black text-sky-400">{totalProtein} جم</div>
                </div>
              </div>

              {/* Workouts (Pending vs Done) + Meals */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 fire-card rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-black text-white">🏋️ جدول التمارين</h2>
                    <div className="flex flex-wrap gap-1">
                      {DAYS_LIST.map(day => (
                        <button key={day} type="button" onClick={() => setSelectedDay(day)} className={`px-2.5 py-1 rounded-lg text-xs font-bold ${selectedDay === day ? 'flame-btn text-white' : 'bg-[#0D0E0E] text-[#B0A695] border border-[#3A2A1E]'}`}>
                          {day}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="text-xs font-black text-[#F6B819]">⏳ تمارين قيد التنفيذ ({pendingW.length})</div>
                    {pendingW.length ? pendingW.map(renderClientWorkoutCard) : <div className="p-4 rounded-xl bg-[#0D0E0E] text-center text-xs text-emerald-400 font-bold">🎉 أنهيت جميع التمارين المطلوبة!</div>}
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[#3A2A1E]">
                    <div className="text-xs font-black text-emerald-400">✅ التمارين التي تم إنجازها ({doneW.length})</div>
                    {doneW.length ? doneW.map(renderClientWorkoutCard) : <div className="p-4 rounded-xl bg-[#0D0E0E] text-center text-xs text-[#B0A695]">اضغط "تحديد كمنجز" بعد التمرين لينتقل هنا.</div>}
                  </div>
                </div>

                {/* Diet Column */}
                <div className="lg:col-span-5 fire-card rounded-2xl p-5 space-y-3">
                  <h2 className="text-lg font-black text-white">🥗 النظام الغذائي اليومي</h2>
                  {myMeals.map(m => (
                    <div key={m.id} className={`p-3.5 rounded-xl bg-[#0D0E0E] border ${m.is_completed ? 'border-emerald-500/50' : 'border-[#3A2A1E]'} space-y-2`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-sm text-[#F6B819]">{m.meal_type}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setChatCategory('تغذية');
                              setChatRelated(`وجبة ${m.meal_type}`);
                              document.getElementById('client-chat-box')?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            className="px-2 py-0.5 rounded bg-[#1D201E] text-[#F6B819] text-[11px] font-bold"
                          >
                            💬 ملاحظة
                          </button>
                          <button type="button" onClick={() => toggleMealDone(m.id)} className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${m.is_completed ? 'bg-emerald-600 text-white' : 'bg-[#1D201E] text-[#B0A695]'}`}>
                            {m.is_completed ? '✓ تمت' : 'تحديد'}
                          </button>
                        </div>
                      </div>
                      <p className={`text-xs text-[#D6CCBC] ${m.is_completed ? 'line-through opacity-60' : ''}`}>{m.description}</p>
                      <div className="text-[11px] text-[#B0A695]">🔥 {m.calories} سعرة • 🥩 {m.protein} جم بروتين</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Client Chat & Body Weight Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div id="client-chat-box" className="lg:col-span-7 fire-card rounded-2xl p-5 space-y-4">
                  <h2 className="text-lg font-black text-white flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#E84C14]" />
                    <span>شات وملاحظاتك مع {coachSettings.coach_name}</span>
                  </h2>
                  <div className="bg-[#0D0E0E] rounded-xl border border-[#3A2A1E] p-3.5 space-y-2.5 max-h-64 overflow-y-auto">
                    {myMessages.map(msg => (
                      <div key={msg.id} className={`flex ${msg.sender_role === 'client' ? 'justify-start' : 'justify-end'}`}>
                        <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 border text-xs space-y-1 ${msg.sender_role === 'client' ? 'bg-[#E84C14]/15 border-[#E84C14]/40' : 'bg-[#1B1E1C] border-[#3A2A1E]'}`}>
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <b className={msg.sender_role === 'coach' ? 'text-emerald-400' : 'text-[#F6B819]'}>{msg.sender_name}</b>
                            <span className="text-[#B0A695]">{msg.created_at}</span>
                          </div>
                          {msg.related_item && <div className="text-[10px] text-[#F6B819] font-bold">📌 {msg.related_item}</div>}
                          <p className="text-[#F4ECDC] leading-relaxed">{msg.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendClientMessage} className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <select value={chatCategory} onChange={e => setChatCategory(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs">
                        <option value="عام">💬 ملاحظة عامة</option>
                        <option value="تمرين">🏋️ مشكلة في تمرين</option>
                        <option value="تغذية">🥗 ملاحظة في الوجبات</option>
                      </select>
                      <input type="text" value={chatRelated} onChange={e => setChatRelated(e.target.value)} placeholder="التمرين/الوجبة (اختياري)" className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                    </div>
                    <div className="flex gap-2">
                      <input type="text" required value={chatBody} onChange={e => setChatBody(e.target.value)} placeholder="اكتب رسالتك أو مشكلتك هنا..." className="flex-1 px-3 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <button type="submit" className="px-4 py-2.5 rounded-xl flame-btn text-white font-black text-xs inline-flex items-center gap-1">
                        <Send className="w-3.5 h-3.5" /> إرسال
                      </button>
                    </div>
                  </form>
                </div>

                {/* Weight Chart */}
                <div className="lg:col-span-5 fire-card rounded-2xl p-5 space-y-4">
                  <h2 className="text-lg font-black text-white">📈 تطور الوزن</h2>
                  <div className="h-52 w-full bg-[#0D0E0E] rounded-xl p-2 border border-[#3A2A1E]" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={myWeights}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#2A231C" />
                        <XAxis dataKey="logged_at" stroke="#B0A695" fontSize={11} />
                        <YAxis stroke="#B0A695" fontSize={11} domain={['dataMin - 2', 'dataMax + 2']} />
                        <Tooltip contentStyle={{ backgroundColor: '#161817', borderColor: '#E84C14', color: '#F4ECDC' }} />
                        <ReferenceLine y={activeClientProfile.target_weight} stroke="#22C55E" strokeDasharray="4 4" />
                        <Area type="monotone" dataKey="weight" stroke="#E84C14" fill="#E84C14" fillOpacity={0.22} strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <form onSubmit={handleAddBodyWeight} className="flex gap-2">
                    <input type="number" step="0.1" required value={newWeightVal} onChange={e => setNewWeightVal(e.target.value)} placeholder="سجّل وزنك اليوم (كجم)" className="flex-1 px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                    <button type="submit" className="px-4 py-2 rounded-xl flame-btn text-white font-black text-xs">حفظ</button>
                  </form>
                </div>
              </div>
            </main>
          );
        })()}

        {/* =============================================================== */}
        {/* VIEW 6: COACH AMMAR ADMIN PANEL */}
        {/* =============================================================== */}
        {view === 'coach' && (
          <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 space-y-6 fade-up">
            {/* Coach Header & Section Switcher */}
            <div className="fire-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1 flame-bar" />
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-[#F6B819]">لوحة تحكم {coachSettings.coach_name} 💪</h1>
                <p className="text-xs text-[#B0A695]">مراجعة طلبات الدفع وتفعيل الحسابات + إدارة المتدربين والتحولات</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setCoachSection('approvals')} className={`px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 ${coachSection === 'approvals' ? 'flame-btn text-white' : 'bg-[#0D0E0E] border border-[#3A2A1E] text-[#D6CCBC]'}`}>
                  <CreditCard className="w-4 h-4" />
                  <span>طلبات الدفع</span>
                  {pendingClients.length > 0 && <span className="px-1.5 py-0.5 rounded-full bg-white text-[#E84C14] text-[10px] font-black">{pendingClients.length}</span>}
                </button>
                <button type="button" onClick={() => setCoachSection('clients')} className={`px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 ${coachSection === 'clients' ? 'flame-btn text-white' : 'bg-[#0D0E0E] border border-[#3A2A1E] text-[#D6CCBC]'}`}>
                  <Users className="w-4 h-4" />
                  <span>المتدربين النشطين ({approvedClients.length})</span>
                </button>
                <button type="button" onClick={() => setCoachSection('branding')} className={`px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 ${coachSection === 'branding' ? 'flame-btn text-white' : 'bg-[#0D0E0E] border border-[#3A2A1E] text-[#D6CCBC]'}`}>
                  <ImageIcon className="w-4 h-4" />
                  <span>الإحصائيات والتحولات والدفع</span>
                </button>
              </div>
            </div>

            {/* SUB-SECTION A: PENDING PAYMENT APPROVALS */}
            {coachSection === 'approvals' && (
              <div className="space-y-4">
                {pendingClients.length === 0 ? (
                  <div className="fire-card rounded-2xl p-10 text-center text-sm text-[#B0A695]">
                    ✅ لا توجد طلبات دفع معلّقة حالياً. جميع المتدربين مفعّلين!
                  </div>
                ) : (
                  pendingClients.map(pc => (
                    <div key={pc.id} className="fire-card rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#3A2A1E]">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold">⏳ بانتظار تأكيد الدفع</span>
                          <h3 className="text-lg font-black text-white mt-1">{pc.full_name}</h3>
                          <div className="text-xs text-[#B0A695]">{pc.email} • {pc.phone} • الباقة: <b className="text-[#F6B819]">{pc.package_name} ({pc.package_price} ج)</b></div>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => approveClientPayment(pc.id)} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs inline-flex items-center gap-1.5">
                            <Check className="w-4 h-4" /> تأكيد الدفع وتفعيل الحساب
                          </button>
                          <button type="button" onClick={() => rejectClientPayment(pc.id)} className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold text-xs">
                            رفض
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="p-3.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] space-y-1.5">
                          <div className="font-black text-[#F6B819]">💳 تفاصيل التحويل</div>
                          <div>الطريقة: <b>{pc.payment_method}</b></div>
                          <div>رقم المحوّل منه: <b dir="ltr">{pc.payment_sender_number}</b></div>
                          {pc.payment_receipt_note && <div>ملاحظة: {pc.payment_receipt_note}</div>}
                          {pc.receipt_analysis && (
                            <div className={`mt-2 p-2 rounded-lg border text-[11px] font-bold flex items-center justify-between gap-2 ${
                              pc.receipt_analysis.status === 'verified'
                                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                                : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                            }`}>
                              <span>{pc.receipt_analysis.status === 'verified' ? '✅ فحص الصورة: طبيعية' : '⚠️ فحص الصورة: ' + pc.receipt_analysis.summary}</span>
                              <span dir="ltr">{pc.receipt_analysis.dimensions}</span>
                            </div>
                          )}
                          {pc.payment_receipt_preview && <img src={pc.payment_receipt_preview} alt="إيصال" className="mt-2 max-h-40 rounded-lg border border-[#3A2A1E]" />}
                        </div>
                        <div className="p-3.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] space-y-1.5">
                          <div className="font-black text-[#F6B819]">📋 ملخص استمارة العميل</div>
                          <div>الهدف: <b>{pc.goal}</b> | الوزن: <b>{pc.current_weight} → {pc.target_weight} كجم</b></div>
                          <div>الأمراض/الإصابات: {pc.intake_form?.chronic_diseases || 'لا يوجد'} / {pc.intake_form?.injuries || 'لا يوجد'}</div>
                          <div>التكميم: <b>{pc.intake_form?.has_sleeve ? `نعم (${pc.intake_form.sleeve_date || ''})` : 'لا'}</b></div>
                          <div>التمرين: {pc.intake_form?.home_equipment || '—'} ({pc.intake_form?.days_per_week || ''})</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* SUB-SECTION B: MANAGE APPROVED CLIENTS */}
            {coachSection === 'clients' && (() => {
              const selClient = approvedClients.find(c => c.id === selectedClientId) || approvedClients[0];
              const cWorkouts = selClient ? workouts.filter(w => w.client_id === selClient.id) : [];
              const cMeals = selClient ? meals.filter(m => m.client_id === selClient.id) : [];
              const cMsgs = selClient ? messages.filter(m => m.client_id === selClient.id) : [];

              return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-4 fire-card rounded-2xl p-4 space-y-2">
                    <div className="text-xs font-black text-[#F6B819] mb-2">قائمة المتدربين المفعّلين</div>
                    {approvedClients.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedClientId(c.id)}
                        className={`w-full text-right p-3 rounded-xl border transition ${selClient?.id === c.id ? 'bg-[#E84C14]/20 border-[#F6B819]' : 'bg-[#0D0E0E] border-[#3A2A1E]'}`}
                      >
                        <div className="font-black text-sm text-white">{c.full_name}</div>
                        <div className="text-[11px] text-[#B0A695]">{c.goal} • {c.current_weight} كجم</div>
                      </button>
                    ))}
                  </div>

                  {selClient && (
                    <div className="lg:col-span-8 fire-card rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#3A2A1E]">
                        <div>
                          <h2 className="text-lg font-black text-white">{selClient.full_name}</h2>
                          <p className="text-xs text-[#B0A695]">باقة {selClient.package_name} • {selClient.goal}</p>
                        </div>
                        <div className="flex flex-wrap gap-1 bg-[#0D0E0E] p-1 rounded-xl border border-[#3A2A1E]">
                          {[
                            { id: 'workouts', label: 'التمارين والفيديو' },
                            { id: 'meals', label: 'الدايت' },
                            { id: 'chat', label: `الشات (${cMsgs.length})` },
                            { id: 'intake', label: 'استمارة العميل' }
                          ].map(t => (
                            <button key={t.id} type="button" onClick={() => setCoachClientTab(t.id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${coachClientTab === t.id ? 'flame-btn text-white' : 'text-[#B0A695]'}`}>
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {coachClientTab === 'workouts' && (
                        <div className="space-y-4">
                          <form onSubmit={handleCoachAddWorkout} className="p-4 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] space-y-3">
                            <div className="text-xs font-black text-[#F6B819]">إضافة تمرين + رابط فيديو يوتيوب</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <select value={newWorkout.day_name} onChange={e => setNewWorkout({ ...newWorkout, day_name: e.target.value })} className="px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs">
                                {DAYS_LIST.slice(1).map(d => <option key={d} value={d}>{d}</option>)}
                              </select>
                              <input type="text" required placeholder="اسم التمرين" value={newWorkout.title} onChange={e => setNewWorkout({ ...newWorkout, title: e.target.value })} className="px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                              <input type="text" required placeholder="المجموعات × التكرارات" value={newWorkout.sets_reps} onChange={e => setNewWorkout({ ...newWorkout, sets_reps: e.target.value })} className="px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                              <input type="url" placeholder="رابط فيديو يوتيوب (watch?v= أو youtu.be)" dir="ltr" value={newWorkout.video_url} onChange={e => setNewWorkout({ ...newWorkout, video_url: e.target.value })} className="px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                            </div>
                            <input type="text" placeholder="ملاحظات الأداء" value={newWorkout.notes} onChange={e => setNewWorkout({ ...newWorkout, notes: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                            <button type="submit" className="px-4 py-2 rounded-lg flame-btn text-white font-black text-xs">+ إضافة التمرين</button>
                          </form>

                          <div className="space-y-2">
                            {cWorkouts.map(w => {
                              const wLogs = workoutLogs.filter(l => l.workout_id === w.id && l.client_id === selClient.id);
                              return (
                                <div key={w.id} className="p-3 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] flex items-start justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-2 text-xs">
                                      <span className="px-2 py-0.5 rounded bg-[#E84C14]/20 text-[#F6B819] font-bold">{w.day_name}</span>
                                      <span className={`font-bold ${w.is_completed ? 'text-emerald-400' : 'text-amber-300'}`}>{w.is_completed ? '✓ منجز' : '⏳ متبقي'}</span>
                                      <b className="text-white">{w.title}</b>
                                    </div>
                                    <div className="text-[11px] text-[#B0A695] mt-1">{w.sets_reps} {wLogs[0] && `• آخر وزن سجله المتدرب: ${wLogs[0].weight_kg} كجم (${wLogs[0].sets_done}×${wLogs[0].reps_done})`}</div>
                                  </div>
                                  <button type="button" onClick={() => setWorkouts(p => p.filter(item => item.id !== w.id))} className="p-1.5 rounded-lg bg-red-500/15 text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {coachClientTab === 'meals' && (
                        <div className="space-y-4">
                          <form onSubmit={handleCoachAddMeal} className="p-4 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] space-y-2.5">
                            <div className="grid grid-cols-3 gap-2">
                              <select value={newMeal.meal_type} onChange={e => setNewMeal({ ...newMeal, meal_type: e.target.value })} className="px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs">
                                <option value="الفطار">الفطار</option>
                                <option value="الغداء">الغداء</option>
                                <option value="سناك">سناك</option>
                                <option value="العشاء">العشاء</option>
                              </select>
                              <input type="number" placeholder="السعرات" value={newMeal.calories} onChange={e => setNewMeal({ ...newMeal, calories: e.target.value })} className="px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                              <input type="number" placeholder="البروتين جم" value={newMeal.protein} onChange={e => setNewMeal({ ...newMeal, protein: e.target.value })} className="px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                            </div>
                            <input type="text" required placeholder="تفاصيل الوجبة والبدائل" value={newMeal.description} onChange={e => setNewMeal({ ...newMeal, description: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#161817] border border-[#3A2A1E] text-white text-xs" />
                            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-black text-xs">+ إضافة الوجبة</button>
                          </form>
                          {cMeals.map(m => (
                            <div key={m.id} className="p-3 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] flex justify-between items-center text-xs">
                              <div><b className="text-[#F6B819]">{m.meal_type}:</b> {m.description} ({m.calories} سعرة)</div>
                              <button type="button" onClick={() => setMeals(p => p.filter(item => item.id !== m.id))} className="p-1.5 rounded bg-red-500/15 text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          ))}
                        </div>
                      )}

                      {coachClientTab === 'chat' && (
                        <div className="space-y-3">
                          <div className="bg-[#0D0E0E] rounded-xl border border-[#3A2A1E] p-3.5 space-y-2.5 max-h-64 overflow-y-auto">
                            {cMsgs.map(msg => (
                              <div key={msg.id} className={`flex ${msg.sender_role === 'coach' ? 'justify-start' : 'justify-end'}`}>
                                <div className={`max-w-[85%] rounded-xl px-3 py-2 border text-xs ${msg.sender_role === 'coach' ? 'bg-emerald-950/40 border-emerald-500/40' : 'bg-[#1B1E1C] border-[#3A2A1E]'}`}>
                                  <div className="font-bold text-[#F6B819] mb-0.5">{msg.sender_name} {msg.related_item && `• (${msg.related_item})`}</div>
                                  <p className="text-[#F4ECDC]">{msg.body}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                          <form onSubmit={handleCoachReply} className="flex gap-2">
                            <input type="text" required value={coachReplyText} onChange={e => setCoachReplyText(e.target.value)} placeholder="اكتب ردك للمتدرب..." className="flex-1 px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black text-xs">إرسال الرد</button>
                          </form>
                        </div>
                      )}

                      {coachClientTab === 'intake' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          {Object.entries(selClient.intake_form || {}).filter(([k, v]) => v && k !== 'password' && k !== 'payment_receipt_preview').map(([k, v]) => (
                            <div key={k} className="p-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E]">
                              <div className="text-[10px] text-[#B0A695]">{k}</div>
                              <div className="font-bold text-white mt-0.5">{String(v)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* SUB-SECTION C: STATS, TRANSFORMATIONS & PAYMENT SETTINGS (MOBILE-FRIENDLY FOR COACH AMMAR) */}
            {coachSection === 'branding' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 fire-card rounded-2xl p-5 space-y-3">
                  <h2 className="text-base font-black text-[#F6B819]">📊 إحصائيات الصفحة الرئيسية وأرقام الدفع</h2>
                  <p className="text-[11px] text-[#B0A695]">عدّل الأرقام دي من موبايلك في أي وقت وهتتحدث فوراً في الصفحة الرئيسية</p>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-[#B0A695] mb-1">عدد المتدربين النشطين</label>
                      <input type="number" min="0" value={coachSettings.active_clients_count} onChange={e => setCoachSettings({ ...coachSettings, active_clients_count: parseInt(e.target.value, 10) || 0 })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm font-bold" />
                    </div>
                    <div>
                      <label className="block text-xs text-[#B0A695] mb-1">عدد قصص التحول</label>
                      <input type="number" min="0" value={coachSettings.transformations_count} onChange={e => setCoachSettings({ ...coachSettings, transformations_count: parseInt(e.target.value, 10) || 0 })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm font-bold" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-[#B0A695] mb-1">نسبة الالتزام والمتابعة</label>
                      <input type="text" value={coachSettings.commitment_rate} onChange={e => setCoachSettings({ ...coachSettings, commitment_rate: e.target.value })} placeholder="100%" className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm font-bold" />
                    </div>
                    <div>
                      <label className="block text-xs text-[#B0A695] mb-1">اسم الكوتش</label>
                      <input type="text" value={coachSettings.coach_name} onChange={e => setCoachSettings({ ...coachSettings, coach_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#B0A695] mb-1">رقم فودافون كاش (طريقة الدفع الوحيدة)</label>
                    <input type="tel" dir="ltr" value={coachSettings.vodafone_cash} onChange={e => setCoachSettings({ ...coachSettings, vodafone_cash: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-red-500/40 text-white text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#B0A695] mb-1">رابط تنبيه خارجي فوري (Webhook / Telegram — اختياري)</label>
                    <input type="url" dir="ltr" placeholder="https://..." value={coachSettings.alert_webhook_url || ''} onChange={e => setCoachSettings({ ...coachSettings, alert_webhook_url: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={handleSaveCoachSettings} className="flex-1 py-2.5 rounded-xl flame-btn text-white font-black text-xs">
                      حفظ وتحديث الموقع فوراً
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== 'undefined' && 'Notification' in window) {
                          window.Notification.requestPermission().then(p => {
                            notify(p === 'granted' ? '🔔 تم تفعيل تنبيهات المتصفح اللحظية!' : 'لم يتم السماح بتنبيهات المتصفح', p === 'granted' ? 'success' : 'error');
                          });
                        } else {
                          playNotificationChime();
                          notify('التنبيه الصوتي والداخلي مفعّل داخل الموقع ✓');
                        }
                      }}
                      className="px-3 py-2.5 rounded-xl bg-[#1D201E] hover:bg-[#282C29] border border-[#3A2A1E] text-[#F6B819] font-bold text-xs"
                    >
                      🔔 تفعيل الإشعارات
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 fire-card rounded-2xl p-5 space-y-4">
                  <h2 className="text-base font-black text-[#F6B819]">📸 إضافة تحول جديد للصفحة الرئيسية</h2>
                  <form onSubmit={handleAddTransformation} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <input type="text" required placeholder="اسم/وصف المتدرب (مثال: محمد ع. - 28 سنة)" value={newTrans.client_label} onChange={e => setNewTrans({ ...newTrans, client_label: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="text" required placeholder="المدة (مثال: 12 أسبوع)" value={newTrans.duration} onChange={e => setNewTrans({ ...newTrans, duration: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="number" step="0.1" placeholder="الوزن قبل (كجم)" value={newTrans.weight_before} onChange={e => setNewTrans({ ...newTrans, weight_before: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                      <input type="number" step="0.1" placeholder="الوزن بعد (كجم)" value={newTrans.weight_after} onChange={e => setNewTrans({ ...newTrans, weight_after: e.target.value })} className="px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                    </div>
                    <input type="text" required placeholder="ملخص النتيجة" value={newTrans.result_summary} onChange={e => setNewTrans({ ...newTrans, result_summary: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-xs" />
                    <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#0D0E0E] border border-dashed border-[#3A2A1E] text-xs text-[#B0A695] cursor-pointer">
                      <Upload className="w-4 h-4 text-[#F6B819]" />
                      <span>{newTrans.image_url ? 'تم اختيار صورة التحول ✓' : 'رفع صورة قبل وبعد (اختياري)'}</span>
                      <input type="file" accept="image/*" onChange={handleTransformationImageUpload} className="hidden" />
                    </label>
                    <button type="submit" className="px-5 py-2.5 rounded-xl flame-btn text-white font-black text-xs">+ نشر التحول في الموقع</button>
                  </form>

                  {/* Published Transformations List with Delete Control */}
                  <div className="pt-3 border-t border-[#3A2A1E] space-y-2">
                    <div className="text-xs font-bold text-[#B0A695]">التحولات المنشورة حالياً ({transformations.length}):</div>
                    {transformations.map(tr => (
                      <div key={tr.id} className="p-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{tr.client_label} <span className="text-[#F6B819]">({tr.duration})</span></div>
                          <div className="text-[11px] text-[#B0A695] truncate">{tr.weight_before} ← {tr.weight_after} كجم • {tr.result_summary}</div>
                        </div>
                        <button type="button" onClick={() => handleDeleteTransformation(tr.id)} className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-300 shrink-0" title="حذف التحول">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </main>
        )}

        {/* FOOTER */}
        <footer className="border-t border-[#3A2A1E] py-5 text-center text-xs text-[#B0A695] mt-auto">
          <div className="font-black text-[#F6B819] tracking-widest">NARUTO COACHING</div>
          <div className="text-[11px] mt-0.5">FOCUS • DISCIPLINE • TRANSFORMATION</div>
        </footer>
      </div>

      {/* SUPABASE MODAL */}
      {showSbModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowSbModal(false)}>
          <div className="bg-[#161817] border border-[#3A2A1E] rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#3A2A1E]">
              <h2 className="font-black text-base text-[#F6B819] flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-400" /> إعداد ربط Supabase
              </h2>
              <button type="button" onClick={() => setShowSbModal(false)} className="text-[#B0A695] hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-5 pt-3 flex gap-3 border-b border-[#3A2A1E]">
              <button type="button" onClick={() => setSbModalTab('connect')} className={`pb-2 text-xs font-bold border-b-2 ${sbModalTab === 'connect' ? 'border-[#E84C14] text-[#F6B819]' : 'border-transparent text-[#B0A695]'}`}>1. مفاتيح الاتصال</button>
              <button type="button" onClick={() => setSbModalTab('sql')} className={`pb-2 text-xs font-bold border-b-2 ${sbModalTab === 'sql' ? 'border-[#E84C14] text-[#F6B819]' : 'border-transparent text-[#B0A695]'}`}>2. كود الجداول (SQL)</button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {sbModalTab === 'connect' ? (
                <div className="space-y-3">
                  <input type="url" dir="ltr" placeholder="https://xxxx.supabase.co" value={sbConfig.url} onChange={e => setSbConfig({ ...sbConfig, url: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                  <input type="text" dir="ltr" placeholder="Publishable / Anon Key" value={sbConfig.anonKey} onChange={e => setSbConfig({ ...sbConfig, anonKey: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E0E] border border-[#3A2A1E] text-white text-sm" />
                  <button type="button" onClick={() => { safeSave('naruto_sb_config', sbConfig); notify('تم حفظ بيانات Supabase'); setShowSbModal(false); }} className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs">
                    حفظ الإعدادات
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <button type="button" onClick={() => { copyText(SQL_SCHEMA); notify('تم نسخ كود SQL الكامل!'); }} className="px-3.5 py-1.5 rounded-lg flame-btn text-white font-bold text-xs inline-flex items-center gap-1.5">
                    <Copy className="w-3.5 h-3.5" /> نسخ كود SQL
                  </button>
                  <pre dir="ltr" className="p-3.5 rounded-xl bg-[#0A0B0B] border border-[#3A2A1E] text-emerald-300 text-[11px] overflow-x-auto max-h-72">{SQL_SCHEMA}</pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className={`fixed bottom-4 left-4 z-50 px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold shadow-2xl fade-up ${
          toast.type === 'error' ? 'bg-red-950/95 border-red-500/50 text-red-100' : 'bg-[#181B19]/95 border-[#F6B819]/60 text-[#F4ECDC]'
        }`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
