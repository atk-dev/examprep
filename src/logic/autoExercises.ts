import type { ExamDB } from '../db/db';

/**
 * Earlier versions made flash cards, true/false and matching items out of each chapter's exam
 * questions. They leaned on the exam's wording and context ("ข้อใด…", "จากรูป…"), which is not
 * foundation knowledge, so they are gone: basic exercises now come only from the question bank
 * (bank 1.3 quick sets written as plain foundation facts, see docs/question-format.md).
 *
 * This removes what those versions left in a phone's database: the made-up questions and their
 * review marks. Attempt history, XP and streaks are kept.
 */
const AUTO_SUFFIX = '-auto';

export async function removeAutoExercises(db: ExamDB) {
  const topics = (await db.topics.toArray()).filter((t) => t.key?.endsWith(AUTO_SUFFIX));
  if (!topics.length) return;
  await db.transaction('rw', [db.topics, db.questions, db.problemStates, db.problemNotes, db.lessonResults], async () => {
    for (const t of topics) {
      await db.questions.where('setKey').equals(t.key!).delete();
      await db.problemStates.where('topicId').equals(t.id!).delete();
      await db.problemNotes.where('topicId').equals(t.id!).delete();
      await db.topics.delete(t.id!);
    }
    // path results of the made-up steps ("basic-<chapter>-auto-…")
    await db.lessonResults.filter((r) => r.key.includes(`${AUTO_SUFFIX}-`)).delete();
  });
}
