import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, deleteDoc, deleteField, doc, getDocFromServer,
  getFirestore, setDoc, setLogLevel, terminate, updateDoc,
} from 'firebase/firestore';
import { createGameStats, migrateLegacyGameScores, type GameRecordEvent } from '../types/gameRecords';
import { recordGameEvents, writeGameRecordBatch } from './gameRecordsServer';

const emulator = process.env.FIRESTORE_EMULATOR_HOST?.match(/^(localhost|127\.0\.0\.1):(\d+)$/);
const projectId = 'demo-jasne-game-records';
const options = { skip: emulator ? false : 'Wymagany lokalny emulator Firestore.', timeout: 75_000 };

test('reguły chronią agregat, pozwalają aktualizować profil oraz chronią potwierdzenia rund', options, async () => {
  const uid = randomUUID();
  const app = initializeApp({ projectId }, uid);
  const adminApp = initializeAdminApp({ projectId }, uid);
  const self = getFirestore(app);
  setLogLevel('silent');
  connectFirestoreEmulator(self, emulator![1], Number(emulator![2]), { mockUserToken: { sub: uid } });
  const ref = doc(self, 'users', uid);
  const admin = getAdminFirestore(adminApp);
  try {
    const gameStats = { ...createGameStats(), surferVerifiedXp: { xp: 20 }, revision: 1 };
    const profile = { profile: { nickname: 'Uczeń E8' }, schemaVersion: 2 };
    await assert.rejects(setDoc(ref, { ...profile, gameStats }), { code: 'permission-denied' });
    await setDoc(ref, profile);
    await deleteDoc(ref);
    await setDoc(ref, profile);
    await assert.rejects(setDoc(ref, { gameStats }, { merge: true }), { code: 'permission-denied' });
    await admin.doc(ref.path).set({ gameStats }, { merge: true });
    await admin.doc(`${ref.path}/game_record_receipts/round`).set({ recordedAt: 123 });
    await updateDoc(ref, { 'profile.nickname': 'Nowa nazwa' });
    await setDoc(ref, { gamificationPublic: { xp: 40 } }, { merge: true });
    assert.deepEqual((await getDocFromServer(ref)).get('gameStats'), gameStats);
    await assert.rejects(updateDoc(ref, { 'gameStats.surferVerifiedXp.xp': 100 }), { code: 'permission-denied' });
    await assert.rejects(updateDoc(ref, { gameStats: deleteField() }), { code: 'permission-denied' });
    await assert.rejects(setDoc(ref, profile), { code: 'permission-denied' });
    await assert.rejects(deleteDoc(ref), { code: 'permission-denied' });
    const receipt = doc(self, ref.path, 'game_record_receipts', 'round');
    await assert.rejects(getDocFromServer(receipt), { code: 'permission-denied' });
    await assert.rejects(deleteDoc(receipt), { code: 'permission-denied' });
    await assert.rejects(updateDoc(doc(self, 'users', 'someone-else'), { gameStats }), { code: 'permission-denied' });
  } finally {
    await terminate(self);
    await deleteApp(app);
    await deleteAdminApp(adminApp);
  }
});

test('transakcje dwóch urządzeń i ponowienia po utracie odpowiedzi liczą każdą rundę raz', options, async () => {
  const uid = randomUUID();
  const app = initializeAdminApp({ projectId }, uid);
  const admin = getAdminFirestore(app);
  const gameId = 'game_memory_fractions';
  const first: GameRecordEvent = { kind: 'round', roundId: 'round-a', gameId, scorePercent: 70, completedAt: 1000 };
  const second: GameRecordEvent = { ...first, roundId: 'round-b', scorePercent: 80, completedAt: 900 };
  const legacy = migrateLegacyGameScores({ [gameId]: 99 });
  try {
    await Promise.all([recordGameEvents(admin, uid, [first]), recordGameEvents(admin, uid, [second])]);
    await Promise.all([recordGameEvents(admin, uid, legacy), recordGameEvents(admin, uid, legacy)]);
    const retry = await recordGameEvents(admin, uid, [first]);
    assert.deepEqual(retry.acknowledgedRoundIds, [first.roundId]);
    assert.equal(retry.gameStats.revision, 3);
    assert.deepEqual(retry.gameStats.records[gameId], { bestScore: 99, playsCount: 2, lastPlayedAt: 1000 });
    assert.equal(retry.gameStats.surferVerifiedXp.xp, 0);
    assert.equal((await admin.collection(`users/${uid}/game_record_receipts`).get()).size, 3);
  } finally {
    await deleteAdminApp(app);
  }
});

test('potwierdzone XP Surfera jest naliczane raz i trwa po zapisach treningowych', options, async () => {
  const uid = randomUUID();
  const app = initializeAdminApp({ projectId }, uid);
  const admin = getAdminFirestore(app);
  const ref = admin.doc(`users/${uid}`);
  const verified: GameRecordEvent = {
    kind: 'surfer_practice', roundId: 'verified-round', gameId: 'game_lumi_math_surfer',
    scorePercent: 70, completedAt: 123, surferScore: 1000, surferStreak: 15,
  };
  const award = () => admin.runTransaction((transaction) =>
    writeGameRecordBatch(transaction, ref, [verified], 150, { roundId: verified.roundId, xp: 40 }));
  try {
    await award();
    await award();
    const training = await recordGameEvents(admin, uid, [
      { ...verified, roundId: 'practice', surferScore: 2000, surferStreak: 12 },
    ]);
    assert.equal(training.gameStats.surferBestScore, 2000);
    assert.equal(training.gameStats.surferBestStreak, 15);
    assert.equal(training.gameStats.surferVerifiedXp.xp, 40);
    assert.equal(training.gameStats.records[verified.gameId].playsCount, 2);
  } finally {
    await deleteAdminApp(app);
  }
});
