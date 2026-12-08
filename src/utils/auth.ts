import type { AuthSession, School, Trainer, UserRole } from '../types/scheduler';

export const DEFAULT_DEMO_PIN = '1234';
const SESSION_STORAGE_KEY = 'zq_portal_session';

export function loadAuthSession(trainers: Trainer[], schools: School[] = []): AuthSession {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { role: 'admin' };
  }
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { role: 'admin' };
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (parsed.role === 'trainer') {
      const exists = trainers.some((t) => t.id === parsed.trainerId);
      if (exists) {
        return { role: 'trainer', trainerId: parsed.trainerId };
      }
    }
    if (parsed.role === 'school') {
      const exists = schools.some((s) => s.id === parsed.schoolId);
      if (exists) {
        return { role: 'school', schoolId: parsed.schoolId };
      }
    }
    return { role: 'admin' };
  } catch {
    return { role: 'admin' };
  }
}

export function saveAuthSession(session: AuthSession): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function authenticatePortalUser(params: {
  role: UserRole;
  trainerId?: number;
  schoolId?: number;
  pin: string;
  trainers: Trainer[];
  schools?: School[];
}): { session?: AuthSession; error?: string } {
  const { role, trainerId, schoolId, pin, trainers, schools = [] } = params;
  const trimmedPin = pin.trim();
  if (!trimmedPin) {
    return { error: 'Enter your PIN to sign in.' };
  }

  if (role === 'trainer') {
    const trainer = trainers.find((t) => t.id === trainerId);
    if (!trainer) {
      return { error: 'Select a trainer account first.' };
    }
    const expectedPin = trainer.pin?.trim() || DEFAULT_DEMO_PIN;
    if (trimmedPin !== expectedPin) {
      return { error: 'Invalid trainer PIN.' };
    }
    return { session: { role: 'trainer', trainerId: trainer.id } };
  }

  if (role === 'school') {
    const school = schools.find((s) => s.id === schoolId);
    if (!school) {
      return { error: 'Select a school account first.' };
    }
    const expectedPin = school.pin?.trim() || DEFAULT_DEMO_PIN;
    if (trimmedPin !== expectedPin) {
      return { error: 'Invalid school PIN.' };
    }
    return { session: { role: 'school', schoolId: school.id } };
  }

  if (trimmedPin !== DEFAULT_DEMO_PIN) {
    return { error: 'Invalid HQ Admin PIN.' };
  }

  return { session: { role } };
}
