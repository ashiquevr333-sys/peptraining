import type {
  CommonLeave,
  HistoryEntry,
  PepYear,
  ScheduleEntry,
  ScheduleState,
  School,
  SubjectCode,
  Trainer,
} from '../types/scheduler';
import { addDays, getMonday, toIsoDate } from '../utils/dates';

export const DEFAULT_SUBJECTS: SubjectCode[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'];
export const SUBJECTS: SubjectCode[] = DEFAULT_SUBJECTS;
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

export const DEFAULT_CLUSTERS: string[] = [
  'Thiruvananthapuram',
  'Kollam - City & east',
  'Kollam - North (Karunagappally)',
  'Alappuzha - South & east',
  'Alappuzha - North',
  'Ernakulam - Kochi city (Fort Kochi, Nettoor)',
  'Ernakulam - Muvattupuzha',
  'Ernakulam - Aluva side (Mouloodpura, Vidakuzha)',
  'Thrissur - South coast',
  'Thrissur - Chavakkad side',
  'Thrissur - North (Wadakkanchery side)',
  'Palakkad - South',
  'Palakkad - North-west (Pattambi side)',
  'Palakkad - North (Mannarkkad)',
  'Malappuram - Ponnani-Edappal side',
  'Malappuram - Tirur side',
  'Malappuram - Tirurangadi-Vengara side',
  'Malappuram - Kondotty-Chelembra side',
  'Malappuram - Manjeri-Nilambur side',
  'Kozhikode - City',
  'Kozhikode - East (Koduvally)',
  'Kozhikode - North',
  'Wayanad',
  'Kannur - Thalassery side',
  'Kannur - Valapattanam side',
  'Kasaragod - South',
  'Kasaragod - North',
  'Dakshina Kannada - South (Ullal)',
  'Dakshina Kannada - Mangalore north',
  'Dakshina Kannada - East (Puttur-Kadaba side)',
  'Udupi',
  'Kodagu',
  'Shimoga',
  'Vijayanagara',
  'Nilgiris',
  'Lakshadweep',
  'Andaman & Nicobar',
  'Oman - Salalah',
];

const DEFAULT_SCHOOL_SEEDS: { name: string; cluster: string }[] = [
  { name: 'Zahra Park ZeeQue Preschool Koduvally', cluster: 'Kozhikode - East (Koduvally)' },
  { name: 'MEMS ZeeQue Preschool Karanthur', cluster: 'Kozhikode - City' },
  { name: 'ZeeQue Preschool Poonoor', cluster: 'Kozhikode - East (Koduvally)' },
  { name: 'MPS ZeeQue Preschool Koyilandy', cluster: 'Kozhikode - North' },
  { name: 'MPS ZeeQue Preschool Balussery', cluster: 'Kozhikode - North' },
  { name: 'MIS ZeeQue Preschool Eranhipaalam', cluster: 'Kozhikode - City' },
  { name: 'Markazu Swahaba ZeeQue Preschool Calicut', cluster: 'Kozhikode - City' },
  { name: 'CM City Kids ZeeQue Preschool Nallalam', cluster: 'Kozhikode - City' },
  { name: 'Hidaya ZeeQue Preschool Palazhi', cluster: 'Kozhikode - City' },
  { name: 'Thwaiba ZeeQue Preschool Valliyad', cluster: 'Kozhikode - North' },
  { name: 'Swahaba Kids Zone ZeeQue Preschool Kaithapoyil', cluster: 'Kozhikode - East (Koduvally)' },
  { name: 'Guidance ZeeQue Preschool Thiruvambady', cluster: 'Kozhikode - East (Koduvally)' },
  { name: 'Apex ZeeQue Preschool Varam', cluster: 'Kannur - Valapattanam side' },
  { name: 'Markaz ZeeQue Preschool Puthur Panoor', cluster: 'Kannur - Thalassery side' },
  { name: 'MDI ZeeQue Preschool Kallidukk', cluster: 'Dakshina Kannada - East (Puttur-Kadaba side)' },
  { name: 'Ainul Huda ZeeQue Preschool Keezhmadam', cluster: 'Ernakulam - Aluva side (Mouloodpura, Vidakuzha)' },
  { name: 'Zahra Garden ZeeQue Preschool Saidarpalli', cluster: 'Kannur - Thalassery side' },
  { name: 'Al Furqan ZeeQue Preschool Wandoor', cluster: 'Malappuram - Manjeri-Nilambur side' },
  { name: 'KEMS ZeeQue Preschool Manjeri', cluster: 'Malappuram - Manjeri-Nilambur side' },
  { name: 'Irshad ZeeQue Preschool Panthavoor', cluster: 'Malappuram - Ponnani-Edappal side' },
  { name: 'Vadee Marwa ZeeQue Preschool Ayiroor', cluster: 'Malappuram - Ponnani-Edappal side' },
  { name: 'Badrul Huda ZeeQue Preschool Varanakkara', cluster: 'Malappuram - Tirurangadi-Vengara side' },
  { name: 'Nice ZeeQue Preschool Chelembra', cluster: 'Malappuram - Kondotty-Chelembra side' },
  { name: 'MET ZeeQue Preschool Tirur', cluster: 'Malappuram - Tirur side' },
  { name: 'Madar ZeeQue Preschool Vadanappally', cluster: 'Thrissur - Chavakkad side' },
  { name: 'Zahra Garden ZeeQue Preschool Chengalayi', cluster: 'Kannur - Valapattanam side' },
  { name: 'Salama Park ZeeQue Preschool Venkitang', cluster: 'Thrissur - Chavakkad side' },
  { name: 'Markazul Irshadiyya ZeeQue Preschool Palliparamba', cluster: 'Malappuram - Kondotty-Chelembra side' },
  { name: 'Manshau ZeeQue Preschool Mattool', cluster: 'Kannur - Valapattanam side' },
  { name: 'Mujammau ZeeQue Preschool Thrikaripur', cluster: 'Kasaragod - South' },
  { name: 'MPS ZeeQue Preschool Ar Nagar', cluster: 'Malappuram - Tirurangadi-Vengara side' },
  { name: 'Al Huda ZeeQue Preschool Kadampuzha', cluster: 'Malappuram - Tirur side' },
  { name: 'Naqshabandhi Garden ZeeQue Preschool Tanur', cluster: 'Malappuram - Tirur side' },
  { name: 'Makhdoomiyya Garden ZeeQue Preschool Vailathur', cluster: 'Malappuram - Tirur side' },
  { name: "Ma'din Knowledge Garden ZeeQue Preschool South Punnayur", cluster: 'Thrissur - Chavakkad side' },
  { name: 'ZeeQue Preschool Kayamkulam', cluster: 'Alappuzha - South & east' },
  { name: 'MDI ZeeQue Preschool Karulai', cluster: 'Malappuram - Manjeri-Nilambur side' },
  { name: 'Muhammed Irfan ZeeQue Preschool Mannar', cluster: 'Alappuzha - South & east' },
  { name: 'Algebra Global ZeeQue Preschool Koppam', cluster: 'Palakkad - North-west (Pattambi side)' },
  { name: 'Irshadiyya ZeeQue Preschool Kolathur', cluster: 'Malappuram - Manjeri-Nilambur side' },
  { name: 'Izzathul Islam ZeeQue Preschool Moonniyur', cluster: 'Malappuram - Tirurangadi-Vengara side' },
  { name: 'Thajul Ulama ZeeQue Preschool Chiramanangad', cluster: 'Thrissur - North (Wadakkanchery side)' },
  { name: 'Markaz ZeeQue Preschool Kaikamba', cluster: 'Dakshina Kannada - Mangalore north' },
  { name: 'Safara ZeeQue Preschool Kooriyad', cluster: 'Malappuram - Tirurangadi-Vengara side' },
  { name: 'Zahra ZeeQue Preschool Thuravoor', cluster: 'Alappuzha - North' },
  { name: 'Mueeniya ZeeQue Preschool Kakkur', cluster: 'Kozhikode - North' },
  { name: 'Majlis ZeeQue Preschool Uliyil', cluster: 'Kannur - Thalassery side' },
  { name: 'Al Qadisia ZeeQue Preschool Kavalkatte', cluster: 'Dakshina Kannada - East (Puttur-Kadaba side)' },
  { name: 'Majlis Edupark ZeeQue Preschool Mudipu', cluster: 'Dakshina Kannada - South (Ullal)' },
  { name: 'Mayyalaviyya ZeeQue Preschool Mahe', cluster: 'Kannur - Thalassery side' },
];

export function createInitialSchools(): School[] {
  return DEFAULT_SCHOOL_SEEDS.map((item, i) => ({
    id: i + 1,
    name: item.name,
    route: item.cluster,
    mode: 'offline',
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
  C: string[];
  SUB?: SubjectCode[];
  LV?: CommonLeave[];
  sched: ScheduleState;
  uid: number;
  H: HistoryEntry[];
  ARC: ScheduleEntry[];
}

const STORAGE_KEY = 'ptm4';

export function loadPersistedState(): PersistedPayload {
  const defaultSchools = createInitialSchools();
  const defaultTrainers = createInitialTrainers();
  const defaultClusters = [...DEFAULT_CLUSTERS];
  const defaultSubjects = [...DEFAULT_SUBJECTS];
  const empty: PersistedPayload = {
    S: defaultSchools,
    T: defaultTrainers,
    C: defaultClusters,
    SUB: defaultSubjects,
    LV: [],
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
    const hasClusterStore = Array.isArray(parsed.C);
    const clusters = hasClusterStore
      ? parsed.C!.map((c) => String(c).trim()).filter(Boolean)
      : defaultClusters;

    const defaultClusterBySchool = new Map(DEFAULT_SCHOOL_SEEDS.map((s) => [s.name, s.cluster]));
    const schoolsRaw = Array.isArray(parsed.S) && parsed.S.length ? parsed.S : defaultSchools;
    const schools = (hasClusterStore
      ? schoolsRaw
      : schoolsRaw.map((s) =>
          /^Route \d+$/i.test(s.route) && defaultClusterBySchool.has(s.name)
            ? { ...s, route: defaultClusterBySchool.get(s.name)! }
            : s
        )
    ).map((s) => ({
      ...s,
      mode: s.mode === 'online' ? ('online' as const) : ('offline' as const),
    }));

    const hasSubjectStore = Array.isArray(parsed.SUB);
    const subjects = hasSubjectStore
      ? parsed.SUB!.map((s) => String(s).trim()).filter(Boolean)
      : defaultSubjects;

    const trainers = (Array.isArray(parsed.T) && parsed.T.length ? parsed.T : defaultTrainers).map((t) => {
      const filteredSubj = (t.subjects || [])
        .map((s) => String(s).trim())
        .filter((s) => Boolean(s) && subjects.includes(s));
      return {
        ...t,
        rts: Array.isArray(t.rts) ? t.rts : [],
        avd: Array.isArray(t.avd) ? t.avd : [],
        pt: t.pt === 'salary' ? ('salary' as const) : ('session' as const),
        amt: Number(t.amt) || 0,
        gap: t.gap === 45 ? 100 : Number(t.gap) || 100,
        subjects: hasSubjectStore ? filteredSubj : filteredSubj.length ? filteredSubj : [...subjects],
      };
    });

    const sched: ScheduleState =
      parsed.sched && Array.isArray(parsed.sched.entries)
        ? {
            entries: parsed.sched.entries,
            appr: Array.isArray(parsed.sched.appr) ? parsed.sched.appr : [],
            fw: parsed.sched.fw,
            pub: parsed.sched.pub ?? null,
          }
        : { entries: [], appr: [] };

    const commonLeaves: CommonLeave[] = Array.isArray(parsed.LV)
      ? parsed.LV.map((l, idx) => {
          const raw = l as Partial<CommonLeave> & { date?: string };
          const fromDate =
            typeof raw?.fromDate === 'string' && raw.fromDate.trim()
              ? raw.fromDate.trim()
              : typeof raw?.date === 'string'
                ? raw.date.trim()
                : '';
          const toDateRaw =
            typeof raw?.toDate === 'string' && raw.toDate.trim() ? raw.toDate.trim() : fromDate;
          const toDate = toDateRaw >= fromDate ? toDateRaw : fromDate;
          return {
            id: typeof raw?.id === 'string' && raw.id.trim() ? raw.id : `lv-${fromDate}-${idx}`,
            fromDate,
            toDate,
            reason: typeof raw?.reason === 'string' ? raw.reason.trim() : '',
          };
        })
          .filter((l) => Boolean(l.fromDate))
          .sort((a, b) => a.fromDate.localeCompare(b.fromDate) || a.toDate.localeCompare(b.toDate))
      : [];

    return {
      S: schools,
      T: trainers,
      C: clusters,
      SUB: subjects,
      LV: commonLeaves,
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
