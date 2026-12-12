import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CA7_CURATED_MCQ_COUNT,
  CA7_TOPIC_QUIZ_PRESETS,
  formatCa7PackAsImportText,
} from './ca7McqBank';
import { parseStructuredMcqDocument } from '../../server/docxMcqParser';

test('CA7 curated MCQ bank meets Firestore size caps and contains 61 unique questions', () => {
  assert.equal(CA7_CURATED_MCQ_COUNT, 61);
  assert.equal(CA7_TOPIC_QUIZ_PRESETS.length, 8);

  const uniqueIds = new Set<string>();
  for (const pack of CA7_TOPIC_QUIZ_PRESETS) {
    assert.ok(pack.questions.length >= 1 && pack.questions.length <= 50, `${pack.packId} count`);
    assert.ok(pack.title.length <= 120);
    assert.ok(pack.description.length <= 400);
    assert.ok(pack.topic.length <= 80);

    for (const q of pack.questions) {
      uniqueIds.add(q.id);
      assert.ok(q.prompt.length >= 10 && q.prompt.length <= 600, `${q.id} prompt len`);
      assert.equal(q.options.length, 4);
      const distinctOpts = new Set(q.options.map((o) => o.trim().toLowerCase()));
      assert.equal(distinctOpts.size, 4, `${q.id} distinct options`);
      for (const opt of q.options) {
        assert.ok(opt.length >= 3 && opt.length <= 260, `${q.id} option len`);
      }
      assert.ok([0, 1, 2, 3].includes(q.correctIndex), `${q.id} correctIndex`);
      assert.ok(q.explanation.length >= 10 && q.explanation.length <= 500, `${q.id} explanation len`);
      assert.ok(q.topicTag.length <= 48, `${q.id} topicTag len`);
    }
  }

  assert.equal(uniqueIds.size, 61);
});

test('formatCa7PackAsImportText round-trips cleanly through deterministic DOCX/TXT MCQ parser', () => {
  const corePack = CA7_TOPIC_QUIZ_PRESETS.find((p) => p.packId === 'ca7-core-36');
  assert.ok(corePack);
  const text = formatCa7PackAsImportText(corePack);
  const parsed = parseStructuredMcqDocument({
    rawText: text,
    fileName: 'ca7-core-36.txt',
  });

  assert.equal(parsed.questions.length, corePack.questions.length);
  assert.equal(parsed.detectedAnswerCount, corePack.questions.length);
  parsed.questions.forEach((pq, idx) => {
    assert.equal(pq.correctIndex, corePack.questions[idx].correctIndex);
    assert.equal(pq.answerDetected, true);
  });
});
