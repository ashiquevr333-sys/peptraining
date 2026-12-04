export type SubjectCode = string;
export type TrainingMode = 'online' | 'offline';

export interface SchoolSession {
  s: string;
  e: string;
  c: string[];
}

export interface School {
  id: number;
  name: string;
  route: string;
  mode?: TrainingMode;
  days: number[];
  interval: number;
  total?: number;
  last: string | null;
  cls: string[];
  ses: SchoolSession[];
}

export type PayType = 'session' | 'salary';

export interface Trainer {
  id: number;
  name: string;
  subjects: SubjectCode[];
  gap: number;
  rts: string[];
  avd: number[];
  pt: PayType;
  amt: number;
}

export type EntryStatus = 'done' | 'cancel' | undefined;

export interface ScheduleEntry {
  id: number;
  vid: string;
  part: number;
  parts: number;
  school: number;
  route: string;
  subject: SubjectCode;
  sessions: number;
  date: string;
  trainer: number;
  status?: EntryStatus;
  reason?: string;
  cdate?: string;
  trAppr?: EntryApprovalDecision;
  aoAppr?: EntryApprovalDecision;
}

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface EntryApprovalDecision {
  st: ApprovalStatus;
  rem?: string;
  time?: string;
}

export interface ApprovalItem {
  k: string;
  label: string;
  st: ApprovalStatus;
  rem?: string;
  time?: string;
}

export interface ForwardState {
  tr?: string;
  ao?: string;
}

export interface ScheduleState {
  entries: ScheduleEntry[];
  appr: ApprovalItem[];
  fw?: ForwardState;
  pub?: string | null;
}

export interface HistoryEntry {
  school: number;
  trainer: number;
  date: string;
  subject: SubjectCode;
}

export type TabId = 'year' | 'dash' | 'new' | 'app' | 'rep';
export type ScheduleWorkspaceTab = 'planner' | 'settings';
export type SettingsTabId = 'schools' | 'trainers' | 'clusters' | 'subjects';
export type MonthFilterTab = 'sch' | 'today' | 'all' | 'done' | 'cancel';
export type ReportKind = 'date' | 'school' | 'trainer' | 'subject';

export interface ScheduleFilters {
  s: string[];
  t: string[];
  j: string[];
  r: string[];
  f: string;
  e: string;
}

export interface ReportFilters {
  s: string[];
  t: string[];
  j: string[];
  f: string;
  e: string;
}

export interface PepYear {
  id: string;
  label: string;
  status: 'CREATED' | 'ACTIVE';
  period: string;
  description: string;
}
