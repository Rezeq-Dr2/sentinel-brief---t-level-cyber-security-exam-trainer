import test from 'node:test';
import assert from 'node:assert/strict';
import { lintMcqQuizDraft, validateMcqQuizPayload } from './quizLinter';
import { McqQuestion } from './mcqTypes';
import { CA7_TOPIC_QUIZ_PRESETS } from './ca7McqBank';

function makeQ(overrides: Partial<McqQuestion> = {}): McqQuestion {
  return {
    id: 'q1',
    prompt: 'Which protocol encrypts HTTPS traffic cleanly at Layer 4/7?',
    options: [
      'Transport Layer Security (TLS 1.3)',
      'Unencrypted Telnet remote shell (TCP 23)',
      'Plaintext File Transfer Protocol (TCP 21)',
      'Simple Mail Transfer Protocol relay (TCP 25)',
    ],
    correctIndex: 0,
    explanation: 'HTTPS wraps HTTP inside encrypted TLS 1.3 sessions.',
    difficulty: 'intermediate',
    topicTag: 'Secure Protocols',
    answerDetected: true,
    ...overrides,
  };
}

test('lintMcqQuizDraft detects duplicate stems, All of the above, W01 length bias, and US spelling', () => {
  const report = lintMcqQuizDraft([
    makeQ({
      id: 'q1',
      options: [
        'Short',
        'Brief',
        'Small',
        'A disproportionately detailed and extremely verbose technical answer that immediately gives itself away as correct to students',
      ],
      correctIndex: 3,
      explanation: 'OK',
      prompt: 'Which defense mechanism mitigates unauthorized virtualization threats?',
    }),
    makeQ({
      id: 'q2',
      prompt: 'Which defense mechanism mitigates unauthorized virtualization threats?',
      options: ['Opt A', 'Opt A', 'Opt C', 'All of the above'],
      correctIndex: 0,
      answerDetected: false,
    }),
  ]);

  const codes = new Set(report.issues.map((i) => i.code));
  assert.ok(codes.has('W01'), 'Should warn on option length bias');
  assert.ok(codes.has('W02'), 'Should warn on brief explanation');
  assert.ok(codes.has('W04'), 'Should warn on unconfirmed answer');
  assert.ok(codes.has('W05'), 'Should warn on US spelling');
  assert.ok(codes.has('E02'), 'Should flag duplicate stems');
  assert.ok(codes.has('E03'), 'Should flag duplicate options');
  assert.ok(codes.has('E04'), 'Should flag All of the above');
});

test('All curated CA7 MCQ packs pass Valibot schema validation with zero linter errors', () => {
  for (const pack of CA7_TOPIC_QUIZ_PRESETS) {
    const schemaCheck = validateMcqQuizPayload({
      title: pack.title,
      description: pack.description,
      topic: pack.topic,
      questions: pack.questions,
    });
    assert.equal(schemaCheck.valid, true, pack.packId);

    const lint = lintMcqQuizDraft(pack.questions);
    assert.equal(lint.errors.length, 0, `${pack.packId} errors: ${lint.errors.map((e) => e.message).join('; ')}`);
  }
});
