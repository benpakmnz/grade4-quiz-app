import {
  generateMathQuestion, MATH_TOPIC_IDS, isInputCorrect, toMixed, SHAPES,
  countParallelPairs, countRightAngles, sidesParallel, sidesPerpendicular, angleType,
  QUAD_OF, diagonalsEqual, diagonalsPerpendicular
} from './mathQuestions';
import { mathCategories } from './mathCategories';

const RUNS = 1500;
const FRACTION = /^(\d+ )?\d+\/\d+$/;

const texts = (q) => [q.label, q.prompt, q.expr, q.answer, q.unit, q.explanation, ...(q.options || [])].filter(v => v !== undefined);

describe.each(MATH_TOPIC_IDS)('%s', (topic) => {
  test(`${RUNS} random questions are all valid`, () => {
    for (let i = 0; i < RUNS; i++) {
      const q = generateMathQuestion(topic);
      const where = `${topic}: ${JSON.stringify(q)}`;
      expect([where, ['mc', 'input'].includes(q.kind)]).toEqual([where, true]);
      expect([where, Boolean(q.prompt && q.answer && q.explanation && q.label)]).toEqual([where, true]);
      texts(q).forEach(t => {
        expect([where, /NaN|undefined|null|Infinity|\[object/.test(String(t))]).toEqual([where, false]);
      });
      if (q.kind === 'mc') {
        expect([where, q.options.length >= 2]).toEqual([where, true]);
        expect([where, q.options.includes(q.answer)]).toEqual([where, true]);
        expect([where, new Set(q.options).size]).toEqual([where, q.options.length]);
        if (q.optionVisuals) q.options.forEach(o => expect([where, Boolean(q.optionVisuals[o])]).toEqual([where, true]));
      } else {
        expect([where, /^\d+$/.test(q.answer)]).toEqual([where, true]);
        expect([where, Number(q.answer) >= 0 && Number(q.answer) <= 1000000]).toEqual([where, true]);
      }
      // שבר בתשובה תמיד כתוב נכון: מונה קטן מהמכנה במספר מעורב
      if (FRACTION.test(q.answer) && q.answer.includes(' ')) {
        const [, n, d] = q.answer.match(/ (\d+)\/(\d+)$/);
        expect([where, Number(n) < Number(d)]).toEqual([where, true]);
      }
    }
  });
});

test('every math category except the test has a generator, and the test mixes topics', () => {
  mathCategories.filter(c => c.id !== 'mTest').forEach(c => expect(MATH_TOPIC_IDS).toContain(c.id));
  const topics = new Set(Array.from({ length: 300 }, () => generateMathQuestion('mTest').topic));
  expect(topics.size).toBeGreaterThan(8);
});

test('typed answers accept thousands separators and spaces', () => {
  expect(isInputCorrect('12,500', '12500')).toBe(true);
  expect(isInputCorrect(' 12 500 ', '12500')).toBe(true);
  expect(isInputCorrect('012', '12')).toBe(true);
  expect(isInputCorrect('', '0')).toBe(false);
  expect(isInputCorrect('0', '0')).toBe(true);
  expect(isInputCorrect('1250', '12500')).toBe(false);
});

test('mixed numbers', () => {
  expect(toMixed(7, 4)).toBe('1 3/4');
  expect(toMixed(8, 4)).toBe('2');
  expect(toMixed(3, 4)).toBe('3/4');
});

test('the shapes are drawn so that the picture matches the math', () => {
  expect(countParallelPairs(SHAPES.rectangle)).toBe(2);
  expect(countParallelPairs(SHAPES.square)).toBe(2);
  expect(countParallelPairs(SHAPES.parallelogram)).toBe(2);
  expect(countParallelPairs(SHAPES.rhombus)).toBe(2);
  expect(countParallelPairs(SHAPES.trapezoid)).toBe(1);
  expect(countParallelPairs(SHAPES.rightTrapezoid)).toBe(1);
  expect(countParallelPairs(SHAPES.quadrilateral)).toBe(0);
  expect(countParallelPairs(SHAPES.rightTriangle)).toBe(0);
  expect(countParallelPairs(SHAPES.hexagon)).toBe(3);

  expect(countRightAngles(SHAPES.rectangle)).toBe(4);
  expect(countRightAngles(SHAPES.square)).toBe(4);
  expect(countRightAngles(SHAPES.rightTrapezoid)).toBe(2);
  expect(countRightAngles(SHAPES.rightTriangle)).toBe(1);
  expect(countRightAngles(SHAPES.parallelogram)).toBe(0);
  expect(countRightAngles(SHAPES.rhombus)).toBe(0);
  expect(countRightAngles(SHAPES.trapezoid)).toBe(0);

  // המרובע ה"סתמי" לא נראה כמעט-מקביל או כמעט-ישר
  const q = SHAPES.quadrilateral;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    expect(sidesParallel(q, i, j) || sidesPerpendicular(q, i, j)).toBe(false);
  }
  // הריבוע באמת ריבועי
  const [a, b, c] = SHAPES.square.points;
  expect(b[0] - a[0]).toBe(c[1] - b[1]);
});

test('angle types', () => {
  expect(angleType(45)).toBe('חדה');
  expect(angleType(90)).toBe('ישרה');
  expect(angleType(135)).toBe('קהה');
  expect(angleType(180)).toBe('שטוחה');
});

// ---------- בדיקה עצמאית של החשבון: מציבים את התשובה בתרגיל ומחשבים ----------
const toJs = (s) => s
  .replace(/,(?=\d{3})/g, '')
  .replace(/(\d+) (\d+)\/(\d+)/g, '($1+$2/$3)')
  .replace(/×/g, '*')
  .replace(/:/g, '/');
// eslint-disable-next-line no-new-func
const evaluate = (s) => Function(`return (${toJs(s)});`)();
const valueOf = (text) => evaluate(String(text).replace(/,(?=\d{3})/g, ''));

test.each(['mOperations', 'mOrderOps', 'mEquations', 'mFractionAdd'])('%s: the answer really solves the exercise', (topic) => {
  for (let i = 0; i < 2000; i++) {
    const q = generateMathQuestion(topic);
    if (!q.expr || /שארית/.test(q.answer)) continue;
    const [left, right] = q.expr.split('=').map(s => s.trim());
    const filled = (s) => s.replace('□', `(${q.answer})`).replace('?', `(${toJs(q.answer)})`);
    const l = evaluate(filled(left));
    const r = evaluate(filled(right));
    expect([q.expr, q.answer, Math.abs(l - r) < 1e-9]).toEqual([q.expr, q.answer, true]);
  }
});

test('remainder division answers are right', () => {
  for (let i = 0; i < 2000; i++) {
    const q = generateMathQuestion('mOperations');
    if (!/שארית/.test(q.answer)) continue;
    const [a, b] = q.expr.replace(' = ?', '').split(':').map(s => valueOf(s.trim()));
    const [, quot, rem] = q.answer.match(/(\d+) ושארית (\d+)/).map(Number);
    expect([q.expr, quot * b + rem === a && rem < b]).toEqual([q.expr, true]);
  }
});

test('place value: expanded forms and number words describe the same number', () => {
  for (let i = 0; i < 2000; i++) {
    const q = generateMathQuestion('mPlaceValue');
    if (q.label === 'פילוג' && q.expr.includes('+')) expect(valueOf(q.expr)).toBe(valueOf(q.answer));
    if (q.label === 'פילוג' && q.answer.includes('+')) expect(valueOf(q.answer)).toBe(valueOf(q.expr));
  }
});

// ---------- שברים על ישר המספרים: הציור מתאים לתשובה ----------
const lineValue = (v) => {
  const perWhole = Number(Object.keys(v.labels).find(k => v.labels[k] === '1'));
  return v.arrow / perWhole;
};

test('fractions on the number line: the arrow points at the answer', () => {
  let which = 0, pick = 0, between = 0;
  for (let i = 0; i < 3000; i++) {
    const q = generateMathQuestion('mFractionLine');
    const where = JSON.stringify(q);
    if (q.visual && q.visual.arrow !== undefined) {
      which++;
      expect([where, Math.abs(lineValue(q.visual) - valueOf(q.answer)) < 1e-9]).toEqual([where, true]);
      // אף מסיח לא שווה בערכו לתשובה
      q.options.filter(o => o !== q.answer).forEach(o => {
        expect([where, o, Math.abs(valueOf(o) - valueOf(q.answer)) > 1e-9]).toEqual([where, o, true]);
      });
    }
    if (q.optionVisuals) {
      pick++;
      const target = valueOf(q.answer);
      q.options.forEach(o => {
        const hit = Math.abs(lineValue(q.optionVisuals[o]) - target) < 1e-9;
        expect([where, o, hit]).toEqual([where, o, o === q.answer]);
      });
    }
    if (q.label === 'בין אילו שלמים?') {
      between++;
      const [, n, d] = q.prompt.match(/(\d+)\/(\d+)/).map(Number);
      const [, lo, hi] = q.answer.match(/בין (\d+) ל-(\d+)/).map(Number);
      expect([where, lo < n / d && n / d < hi]).toEqual([where, true]);
    }
    if (q.label === 'קרוב ל-0 או ל-1?') {
      const v = valueOf(q.prompt.match(/\d+\/\d+/)[0]);
      const expected = v < 0.5 ? 'ל-0' : v > 0.5 ? 'ל-1' : 'בדיוק באמצע';
      expect([where, q.answer]).toEqual([where, expected]);
    }
  }
  expect(which).toBeGreaterThan(100);
  expect(pick).toBeGreaterThan(100);
  expect(between).toBeGreaterThan(50);
});

// ---------- משפחת המרובעים: השמות והאלכסונים מתאימים לציור ----------
const sideLength = (shape, i) => {
  const p = shape.points;
  const a = p[i];
  const b = p[(i + 1) % p.length];
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
};
const nameFromGeometry = (shape) => {
  const pairs = countParallelPairs(shape);
  if (pairs === 1) return 'טרפז';
  if (pairs !== 2) return 'אחר';
  const right = countRightAngles(shape) === 4;
  const lengths = [0, 1, 2, 3].map(i => sideLength(shape, i));
  const allEqual = Math.max(...lengths) - Math.min(...lengths) < 1;
  if (right) return allEqual ? 'ריבוע' : 'מלבן';
  return countRightAngles(shape) === 0 ? 'מקבילית' : 'אחר';
};

test('every quadrilateral in the family questions is drawn as its name says', () => {
  Object.entries(QUAD_OF).forEach(([key, name]) => {
    expect([key, nameFromGeometry(SHAPES[key])]).toEqual([key, name]);
  });
});

test('diagonals: equal / perpendicular exactly where the rules say, and clearly so in the drawing', () => {
  expect(diagonalsEqual(SHAPES.square)).toBe(true);
  expect(diagonalsEqual(SHAPES.rectangle)).toBe(true);
  expect(diagonalsEqual(SHAPES.rectangle2)).toBe(true);
  expect(diagonalsEqual(SHAPES.parallelogram2)).toBe(false);
  expect(diagonalsPerpendicular(SHAPES.square)).toBe(true);
  expect(diagonalsPerpendicular(SHAPES.rectangle)).toBe(false);
  expect(diagonalsPerpendicular(SHAPES.rectangle2)).toBe(false);
  expect(diagonalsPerpendicular(SHAPES.parallelogram2)).toBe(false);
  // "לא מאונכים" / "לא שווים" - רואים את זה בעין, לא רק בחישוב
  ['rectangle', 'rectangle2', 'parallelogram2'].forEach(key => {
    const [a, b, c, d] = SHAPES[key].points;
    const u = [c[0] - a[0], c[1] - a[1]];
    const v = [d[0] - b[0], d[1] - b[1]];
    const cos = Math.abs(u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
    const angle = (Math.acos(cos) * 180) / Math.PI; // הזווית החדה בין האלכסונים
    expect([key, angle < 70]).toEqual([key, true]);
  });
  const [a, b, c, d] = SHAPES.parallelogram2.points;
  expect(Math.hypot(c[0] - a[0], c[1] - a[1]) / Math.hypot(d[0] - b[0], d[1] - b[1])).toBeGreaterThan(1.3);
});

test('quadrilateral questions about drawn diagonals match the geometry', () => {
  for (let i = 0; i < 2000; i++) {
    const q = generateMathQuestion('mQuadrilaterals');
    if (q.label !== 'האלכסונים') continue;
    const key = Object.keys(SHAPES).find(k => SHAPES[k].points === q.visual.points);
    const yes = q.prompt.includes('שווים') ? diagonalsEqual(SHAPES[key]) : diagonalsPerpendicular(SHAPES[key]);
    expect([q.prompt, key, q.answer]).toEqual([q.prompt, key, yes ? 'כן' : 'לא']);
    expect(q.visual.diagonals).toBe(true);
  }
});
