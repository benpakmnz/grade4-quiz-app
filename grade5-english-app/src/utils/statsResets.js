// איפוס אחוזי ההצלחה של מקצוע לקראת מבחן חדש - בלי לגעת בנקודות, ברצף, במספר השאלות ובהישגים.
//
// כל איפוס מוגדר פעם אחת כאן, עם מזהה משלו. כשהאפליקציה נטענת, האיפוסים שעוד לא בוצעו אצל הילד/ה
// מוחקים את הסטטיסטיקה (correct / total) של הנושאים שלהם, והמזהה נשמר ב-english_statsResets.
// המפתח הזה עובר לענן יחד עם שאר ההתקדמות, כך שאותו איפוס לא ירוץ שוב במכשיר אחר
// (ולא ימחק את מה שתורגל מאז).
import { mathCategories } from '../data/mathCategories';

export const STATS_RESETS_KEY = 'english_statsResets';
const STATS_KEY = 'english_categoryStats';
const BACKUP_KEY = 'english_resetBackup';

export const STATS_RESETS = [
  // מבחן החשבון של 27.12.2026: מתחילים את המוכנות מחדש (המבחן הקודם היה ב-08.11.2026)
  { id: 'math-2026-12-27', topics: mathCategories.map(c => c.id) }
];

const parse = (value, fallback) => {
  try {
    const v = value ? JSON.parse(value) : fallback;
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

/** המזהים של האיפוסים שכבר בוצעו (מתוך הערך השמור) */
export const doneResets = (value) => {
  const list = typeof value === 'string' ? parse(value, []) : value;
  return Array.isArray(list) ? list.filter(x => typeof x === 'string') : [];
};

const pending = (done) => STATS_RESETS.filter(r => !done.includes(r.id));

/** הסטטיסטיקה אחרי האיפוסים שעוד לא בוצעו (בלי לשנות את האובייקט שקיבלנו) */
export const applyResetsToStats = (stats, done = []) => {
  const out = { ...(stats && typeof stats === 'object' ? stats : {}) };
  pending(done).forEach(r => r.topics.forEach(id => { delete out[id]; }));
  return out;
};

/** כל האיפוסים מסומנים כבוצעו (כולל מה שכבר היה ברשימה) */
export const allResetIds = (done = []) => [...new Set([...done, ...STATS_RESETS.map(r => r.id)])];

/**
 * מריץ במכשיר את האיפוסים שעוד לא בוצעו. נקרא כשהאפליקציה נטענת, אחרי הסנכרון מהענן.
 * מחזיר true אם משהו השתנה (ואז צריך לשמור בענן).
 */
export const runStatsResets = () => {
  try {
    const done = doneResets(localStorage.getItem(STATS_RESETS_KEY));
    if (!pending(done).length) return false;

    const stats = parse(localStorage.getItem(STATS_KEY), null);
    if (stats) localStorage.setItem(STATS_KEY, JSON.stringify(applyResetsToStats(stats, done)));

    // גם בגיבוי של "איפוס נתונים" - כדי ש"ביטול האיפוס" לא יחזיר את האחוזים הישנים
    const backup = parse(localStorage.getItem(BACKUP_KEY), null);
    if (backup && backup.data && backup.data[STATS_KEY]) {
      backup.data[STATS_KEY] = JSON.stringify(applyResetsToStats(parse(backup.data[STATS_KEY], {}), done));
      localStorage.setItem(BACKUP_KEY, JSON.stringify(backup));
    }

    localStorage.setItem(STATS_RESETS_KEY, JSON.stringify(allResetIds(done)));
    return true;
  } catch {
    return false;
  }
};
