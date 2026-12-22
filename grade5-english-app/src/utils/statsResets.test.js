import { runStatsResets, applyResetsToStats, STATS_RESETS, STATS_RESETS_KEY } from './statsResets';
import { mergeProgress } from '../services/cloudSync';
import { parseUser } from '../data/userStats';

const MATH_RESET = 'math-2026-12-27';
const stats = () => JSON.parse(localStorage.getItem('english_categoryStats'));

beforeEach(() => localStorage.clear());

test('the math reset covers every math topic (and the summary test), and nothing else', () => {
  const reset = STATS_RESETS.find(r => r.id === MATH_RESET);
  expect(reset.topics).toEqual(expect.arrayContaining(['mPlaceValue', 'mFractionLine', 'mQuadrilaterals', 'mTest']));
  expect(reset.topics.every(id => id.startsWith('m') && id !== 'mixed')).toBe(true);
});

test('resets the math success rates once, and keeps points, other subjects and everything else', () => {
  localStorage.setItem('english_score', '2450');
  localStorage.setItem('english_questionCount', '600');
  localStorage.setItem('english_achievements', JSON.stringify(['first']));
  localStorage.setItem('english_categoryStats', JSON.stringify({
    mAngles: { correct: 25, total: 30 }, mTest: { correct: 9, total: 12 }, isAre: { correct: 30, total: 33 }, hRoots: { correct: 4, total: 5 }
  }));

  expect(runStatsResets()).toBe(true);
  expect(stats()).toEqual({ isAre: { correct: 30, total: 33 }, hRoots: { correct: 4, total: 5 } });
  expect(localStorage.getItem('english_score')).toBe('2450');
  expect(localStorage.getItem('english_questionCount')).toBe('600');
  expect(localStorage.getItem('english_achievements')).toBe(JSON.stringify(['first']));
  expect(JSON.parse(localStorage.getItem(STATS_RESETS_KEY))).toContain(MATH_RESET);

  // מה שמתרגלים אחרי האיפוס נשמר - גם כשהאפליקציה נטענת שוב
  localStorage.setItem('english_categoryStats', JSON.stringify({ ...stats(), mAngles: { correct: 3, total: 4 } }));
  expect(runStatsResets()).toBe(false);
  expect(stats().mAngles).toEqual({ correct: 3, total: 4 });
});

test('a new user just gets the marker', () => {
  expect(runStatsResets()).toBe(true);
  expect(localStorage.getItem('english_categoryStats')).toBeNull();
  expect(JSON.parse(localStorage.getItem(STATS_RESETS_KEY))).toContain(MATH_RESET);
});

test('undoing an earlier "reset data" does not bring the old math rates back', () => {
  localStorage.setItem('english_resetBackup', JSON.stringify({
    ts: 1, data: { english_score: '100', english_categoryStats: JSON.stringify({ mAngles: { correct: 9, total: 9 }, isAre: { correct: 1, total: 1 } }) }
  }));
  runStatsResets();
  const backup = JSON.parse(localStorage.getItem('english_resetBackup'));
  expect(JSON.parse(backup.data.english_categoryStats)).toEqual({ isAre: { correct: 1, total: 1 } });
  expect(backup.data.english_score).toBe('100');
});

test('merging a guest into an account never adds math rates from before the reset', () => {
  const cloud = {
    english_score: '500',
    english_statsResets: JSON.stringify([MATH_RESET]),
    english_categoryStats: JSON.stringify({ mAngles: { correct: 2, total: 3 } })
  };
  const local = {
    english_score: '40',
    english_categoryStats: JSON.stringify({ mAngles: { correct: 20, total: 25 }, isAre: { correct: 1, total: 2 } })
  };
  const merged = mergeProgress(cloud, local);
  expect(JSON.parse(merged.english_categoryStats)).toEqual({ mAngles: { correct: 2, total: 3 }, isAre: { correct: 1, total: 2 } });
  expect(merged.english_score).toBe('540');
  expect(JSON.parse(merged.english_statsResets)).toContain(MATH_RESET);
});

test('reports show a kid who has not opened the app since the reset as already reset', () => {
  const data = { english_categoryStats: JSON.stringify({ mAngles: { correct: 20, total: 25 }, isAre: { correct: 3, total: 3 } }) };
  const before = parseUser('u1', { progress: { data } });
  expect(before.perCategory.find(c => c.id === 'mAngles').total).toBe(0);
  expect(before.perCategory.find(c => c.id === 'isAre').total).toBe(3);

  const after = parseUser('u2', { progress: { data: { ...data, english_statsResets: JSON.stringify([MATH_RESET]) } } });
  expect(after.perCategory.find(c => c.id === 'mAngles').total).toBe(25);
});

test('applyResetsToStats does not change its input', () => {
  const input = { mAngles: { correct: 1, total: 1 } };
  expect(applyResetsToStats(input, [])).toEqual({});
  expect(input).toEqual({ mAngles: { correct: 1, total: 1 } });
});
