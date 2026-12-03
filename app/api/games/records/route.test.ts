import assert from 'node:assert/strict';
import test from 'node:test';
import { createGameRecordsHandler } from '../../../../src/lib/gameRecordsServer';
import { createGameStats } from '../../../../src/types/gameRecords';

const event = {
  kind: 'round', roundId: 'round-1', gameId: 'game_memory_fractions', scorePercent: 70, completedAt: 123,
};

function request(body: unknown, appCheckToken = 'valid-app', idToken = 'valid-user') {
  return new Request('http://localhost/api/games/records', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Firebase-AppCheck': appCheckToken,
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });
}

test('weryfikuje tożsamość i App Check, odrzuca obce pola i respektuje limit', async () => {
  let allowed = true;
  const saved: string[] = [];
  const handler = createGameRecordsHandler({
    verifyIdToken: async (token, checkRevoked) => {
      assert.equal(checkRevoked, true);
      if (token === 'invalid-user') return null;
      return { uid: 'student', firebase: { sign_in_provider: token === 'guest' ? 'anonymous' : 'password' } };
    },
    verifyAppCheck: async (token) => {
      if (token !== 'valid-app') throw new Error('Zły token.');
    },
    checkRateLimit: async () => allowed,
    record: async (uid, events) => {
      saved.push(uid);
      return { acknowledgedRoundIds: events.map((entry) => entry.roundId), gameStats: createGameStats() };
    },
  });
  assert.equal((await handler(request({ events: [event] }, 'valid-app', 'invalid-user'))).status, 401);
  assert.equal((await handler(request({ events: [event] }, 'valid-app', 'guest'))).status, 401);
  assert.equal((await handler(request({ events: [event] }, 'invalid-app'))).status, 403);
  assert.equal((await handler(request({ events: [event], uid: 'someone-else' }))).status, 400);
  assert.equal((await handler(request({ events: [{ ...event, xp: 100 }] }))).status, 400);
  assert.equal((await handler(request({ events: [{ ...event, scorePercent: 70.5 }] }))).status, 400);
  assert.equal((await handler(request({ events: [event, event] }))).status, 400);
  assert.equal((await handler(request({ events: [event], extra: 'x'.repeat(9000) }))).status, 413);
  allowed = false;
  assert.equal((await handler(request({ events: [event] }))).status, 429);
  assert.deepEqual(saved, []);
  allowed = true;
  const response = await handler(request({ events: [event] }));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).acknowledgedRoundIds, ['round-1']);
  assert.deepEqual(saved, ['student']);
});
