import { meaning, languageHint } from "../../content/english";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chapters, stories, tasksFor } from "../../content/catalog";
export function validateContent() {
  assert.equal(stories.length, 6);
  assert.equal(new Set(stories.map((s) => s.genre)).size, 3);
  assert.equal(chapters.length, 72);
  assert.equal(new Set(chapters.map((c) => c.id)).size, 72);
  assert.equal(chapters.filter((c) => c.number === 1).length, 24);
  for (const story of stories) {
    assert(existsSync(`public/art/${story.art}.svg`));
    for (const locale of story.locales)
      assert.deepEqual(
        chapters
          .filter((c) => c.storyId === story.id && c.locale === locale)
          .map((c) => c.number)
          .sort(),
        [1, 2, 3],
      );
  }
  for (const c of chapters) {
    assert(c.goals.length >= 2 && c.goals.length <= 3);
    assert(c.items.length >= 4 && c.items.length <= 6);
    assert(c.recycled.length >= 2);
    assert.equal(c.tasks.length + 1, 7);
    assert.equal(c.routeLabels.length, 2);
    assert.equal(c.endings.length, 2);
    assert.notEqual(c.endings[0], c.endings[1]);
    assert(c.grammar.length > 15);
    assert.equal(c.tasks[5].phase, "transfer");
    assert.equal(c.tasks[0].phase, "guided");
    for (const goal of c.goals)
      assert(
        c.tasks.some((t) => t.skill === goal),
        `${c.id} missing objective ${goal}`,
      );
    for (const t of [...tasksFor(c, 0), ...tasksFor(c, 1)]) {
      assert(meaning(t.model));
      assert(languageHint(t.skill, c.locale));
      assert(t.skill, `${t.id} needs an authored skill`);
      assert(t.prompt && t.model && t.accepted.includes(t.model));
    }
  }
  return {
    stories: 6,
    editions: 24,
    chapters: 72,
    free: 24,
    premium: 48,
    interactionsPerPath: 7,
    recapTasks: 216,
    reviewedEditions: 0,
    publishedEditions: 0,
  };
}
