import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSchools, createInitialTrainers } from '../data/seed';
import { authenticatePortalUser, DEFAULT_DEMO_PIN } from './auth';

test('authenticatePortalUser validates trainer, school, and admin PINs cleanly', () => {
  const trainers = createInitialTrainers();
  const schools = createInitialSchools();

  // Empty PIN is rejected
  assert.equal(
    authenticatePortalUser({ role: 'school', schoolId: schools[0].id, pin: '   ', trainers, schools }).error,
    'Enter your PIN to sign in.'
  );

  // Wrong PINs are rejected per role
  assert.equal(
    authenticatePortalUser({ role: 'trainer', trainerId: trainers[0].id, pin: '9999', trainers, schools }).error,
    'Invalid trainer PIN.'
  );
  assert.equal(
    authenticatePortalUser({ role: 'school', schoolId: schools[0].id, pin: '9999', trainers, schools }).error,
    'Invalid school PIN.'
  );
  assert.equal(
    authenticatePortalUser({ role: 'admin', pin: '0000', trainers, schools }).error,
    'Invalid HQ Admin PIN.'
  );

  // Unknown trainer or school ID is rejected
  assert.equal(
    authenticatePortalUser({ role: 'trainer', trainerId: 99999, pin: DEFAULT_DEMO_PIN, trainers, schools }).error,
    'Select a trainer account first.'
  );
  assert.equal(
    authenticatePortalUser({ role: 'school', schoolId: 99999, pin: DEFAULT_DEMO_PIN, trainers, schools }).error,
    'Select a school account first.'
  );

  // Valid trainer login (default PIN)
  const trOk = authenticatePortalUser({
    role: 'trainer',
    trainerId: trainers[0].id,
    pin: DEFAULT_DEMO_PIN,
    trainers,
    schools,
  });
  assert.equal(trOk.error, undefined);
  assert.deepEqual(trOk.session, { role: 'trainer', trainerId: trainers[0].id });

  // Custom trainer PIN works
  const customTrainers = trainers.map((t, i) => (i === 0 ? { ...t, pin: '4321' } : t));
  assert.equal(
    authenticatePortalUser({
      role: 'trainer',
      trainerId: trainers[0].id,
      pin: DEFAULT_DEMO_PIN,
      trainers: customTrainers,
      schools,
    }).error,
    'Invalid trainer PIN.'
  );
  const customOk = authenticatePortalUser({
    role: 'trainer',
    trainerId: trainers[0].id,
    pin: '4321',
    trainers: customTrainers,
    schools,
  });
  assert.deepEqual(customOk.session, { role: 'trainer', trainerId: trainers[0].id });

  // Valid school login (default and custom PIN)
  const schOk = authenticatePortalUser({
    role: 'school',
    schoolId: schools[0].id,
    pin: DEFAULT_DEMO_PIN,
    trainers,
    schools,
  });
  assert.equal(schOk.error, undefined);
  assert.deepEqual(schOk.session, { role: 'school', schoolId: schools[0].id });

  const customSchools = schools.map((s, i) => (i === 0 ? { ...s, pin: '5678' } : s));
  assert.equal(
    authenticatePortalUser({
      role: 'school',
      schoolId: schools[0].id,
      pin: DEFAULT_DEMO_PIN,
      trainers,
      schools: customSchools,
    }).error,
    'Invalid school PIN.'
  );
  const customSchOk = authenticatePortalUser({
    role: 'school',
    schoolId: schools[0].id,
    pin: '5678',
    trainers,
    schools: customSchools,
  });
  assert.deepEqual(customSchOk.session, { role: 'school', schoolId: schools[0].id });

  // Valid Admin login
  const adminOk = authenticatePortalUser({ role: 'admin', pin: DEFAULT_DEMO_PIN, trainers, schools });
  assert.deepEqual(adminOk.session, { role: 'admin' });
});
