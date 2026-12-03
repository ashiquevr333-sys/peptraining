import type { HistoryEntry, PepYear, ScheduleEntry, ScheduleState, School, SubjectCode, Trainer } from '../types/scheduler';
import { addDays, getMonday, toIsoDate } from '../utils/dates';

export const SUBJECTS: SubjectCode[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'];
export const CLASS_GROUPS = ['LZQ', 'MZQ', 'UZQ'] as const;

export const PEP_YEARS: PepYear[] = [
  {
    id: '2027-28',
    label: '2027-28',
    status: 'CREATED',
    period: '01 Jun 2027 – 31 Mar 2028',
    description: 'Upcoming PEP training year',
  },
  {
    id: '2026-27',
    label: '2026-27',
    status: 'ACTIVE',
    period: '01 Jun 2026 – 31 Mar 2027',
    description: 'Current PEP training year',
  },
];

const SCHOOL_NAMES = [
  'Zahra Park ZeeQue Preschool Koduvally',
  'MEMS ZeeQue Preschool Karanthur',
  'ZeeQue Preschool Poonoor',
  'MPS ZeeQue Preschool Koyilandy',
  'MPS ZeeQue Preschool Balussery',
  'MIS ZeeQue Preschool Eranhipaalam',
  'Markazu Swahaba ZeeQue Preschool Calicut',
  'CM City Kids ZeeQue Preschool Nallalam',
  'Hidaya ZeeQue Preschool Palazhi',
  'Thwaiba ZeeQue Preschool Valliyad',
  'Swahaba Kids Zone ZeeQue Preschool Kaithapoyil',
  'Guidance ZeeQue Preschool Thiruvambady',
  'Apex ZeeQue Preschool Varam',
  'Markaz ZeeQue Preschool Puthur Panoor',
  'MDI ZeeQue Preschool Kallidukk',
  'Ainul Huda ZeeQue Preschool Keezhmadam',
  'Zahra Garden ZeeQue Preschool Saidarpalli',
  'Al Furqan ZeeQue Preschool Wandoor',
  'KEMS ZeeQue Preschool Manjeri',
  'Irshad ZeeQue Preschool Panthavoor',
  'Vadee Marwa ZeeQue Preschool Ayiroor',
  'Badrul Huda ZeeQue Preschool Varanakkara',
  'Nice ZeeQue Preschool Chelembra',
  'MET ZeeQue Preschool Tirur',
  'Madar ZeeQue Preschool Vadanappally',
  'Zahra Garden ZeeQue Preschool Chengalayi',
  'Salama Park ZeeQue Preschool Venkitang',
  'Markazul Irshadiyya ZeeQue Preschool Palliparamba',
  'Manshau ZeeQue Preschool Mattool',
  'Mujammau ZeeQue Preschool Thrikaripur',
  'MPS ZeeQue Preschool Ar Nagar',
  'Al Huda ZeeQue Preschool Kadampuzha',
  'Naqshabandhi Garden ZeeQue Preschool Tanur',
  'Makhdoomiyya Garden ZeeQue Preschool Vailathur',
  "Ma'din Knowledge Garden ZeeQue Preschool South Punnayur",
  'ZeeQue Preschool Kayamkulam',
  'MDI ZeeQue Preschool Karulai',
  'Muhammed Irfan ZeeQue Preschool Mannar',
  'Algebra Global ZeeQue Preschool Koppam',
  'Irshadiyya ZeeQue Preschool Kolathur',
  'Izzathul Islam ZeeQue Preschool Moonniyur',
  'Thajul Ulama ZeeQue Preschool Chiramanangad',
  'Markaz ZeeQue Preschool Kaikamba',
  'Safara ZeeQue Preschool Kooriyad',
  'Zahra ZeeQue Preschool Thuravoor',
  'Mueeniya ZeeQue Preschool Kakkur',
  'Majlis ZeeQue Preschool Uliyil',
  'Al Qadisia ZeeQue Preschool Kavalkatte',
  'Majlis Edupark ZeeQue Preschool Mudipu',
  'Mayyalaviyya ZeeQue Preschool Mahe',
];

const ROUTE_SIZES = [6, 6, 6, 6, 6, 5, 5, 5, 5];

function routeForIndex(idx: number): string {
  let i = idx;
  let r = 0;
  while (i >= ROUTE_SIZES[r] && r < ROUTE_SIZES.length - 1) {
    i -= ROUTE_SIZES[r];
    r++;
  }
  return `Route ${r + 1}`;
}

export function createInitialSchools(): School[] {
  return SCHOOL_NAMES.map((name, i) => ({
    id: i + 1,
    name,
    route: routeForIndex(i),
    days: [1, 2, 3, 4, 5, 6],
    interval: 30,
    last: null,
    cls: ['LZQ', 'MZQ', 'UZQ'],
    ses: [
      { s: '09:00', e: '12:30', c: ['LZQ', 'MZQ'] },
      { s: '13:30', e: '16:00', c: ['UZQ'] },
    ],
  }));
}

const TRAINER_NAMES = [
  'Usman Saqafi',
  'Sadik',
  'Shafeeque KY',
  'Yousf Ali Saqafi',
  'Shafeeque',
  'Ansar Saqafi',
  'Habeeb Saqafi',
  'Iliyas Abdulla',
];

export function createInitialTrainers(): Trainer[] {
  return TRAINER_NAMES.map((name, i) => ({
    id: i + 1,
    name,
    subjects: [...SUBJECTS],
    gap: 100,
    rts: [],
    avd: [],
    pt: 'session',
    amt: 0,
  }));
}

export function getDefaultDateRange(now: Date = new Date()): { from: string; to: string } {
  const nextMon = addDays(getMonday(now), 7);
  return {
    from: toIsoDate(nextMon),
    to: toIsoDate(addDays(nextMon, 27)),
  };
}

export interface PersistedPayload {
  S: School[];
  T: Trainer[];
  sched: ScheduleState;
  uid: number;
  H: HistoryEntry[];
  ARC: ScheduleEntry[];
}

const STORAGE_KEY = 'ptm4';

export function loadPersistedState(): PersistedPayload {
  const defaultSchools = createInitialSchools();
  const defaultTrainers = createInitialTrainers();
  const empty: PersistedPayload = {
    S: defaultSchools,
    T: defaultTrainers,
    sched: { entries: [], appr: [] },
    uid: 1,
    H: [],
    ARC: [],
  };

  if (typeof window === 'undefined' || !window.localStorage) {
    return empty;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedPayload>;
    const schools = Array.isArray(parsed.S) && parsed.S.length ? parsed.S : defaultSchools;
    const trainers = (Array.isArray(parsed.T) && parsed.T.length ? parsed.T : defaultTrainers).map((t) => {
      const filteredSubj = (t.subjects || []).filter((s): s is SubjectCode => SUBJECTS.includes(s));
      return {
        ...t,
        rts: Array.isArray(t.rts) ? t.rts : [],
        avd: Array.isArray(t.avd) ? t.avd : [],
        pt: t.pt === 'salary' ? ('salary' as const) : ('session' as const),
        amt: Number(t.amt) || 0,
        gap: t.gap === 45 ? 100 : Number(t.gap) || 100,
        subjects: filteredSubj.length ? filteredSubj : [...SUBJECTS],
      };
    });

    let sched: ScheduleState =
      parsed.sched && Array.isArray(parsed.sched.entries)
        ? {
            entries: parsed.sched.entries,
            appr: Array.isArray(parsed.sched.appr) ? parsed.sched.appr : [],
            fw: parsed.sched.fw,
            pub: parsed.sched.pub ?? null,
          }
        : { entries: [], appr: [] };

    if (sched.entries.some((e) => !SUBJECTS.includes(e.subject))) {
      sched = { entries: [], appr: [] };
    }

    return {
      S: schools,
      T: trainers,
      sched,
      uid: Number(parsed.uid) || 1,
      H: Array.isArray(parsed.H) ? parsed.H : [],
      ARC: Array.isArray(parsed.ARC) ? parsed.ARC : [],
    };
  } catch {
    return empty;
  }
}

export function savePersistedState(payload: PersistedPayload): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
