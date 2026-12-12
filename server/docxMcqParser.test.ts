import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStructuredMcqDocument } from './docxMcqParser.ts';

test('parses 50 numbered MCQs with a bottom Answer Key section in milliseconds', () => {
  const lines: string[] = ['Year 1 Core Cyber Security Mock Exam (50 Questions)', ''];
  const answers: string[] = ['', 'Answer Key'];
  const letters = ['A', 'B', 'C', 'D'] as const;

  for (let i = 1; i <= 50; i += 1) {
    lines.push(`${i}. Which control best mitigates security risk #${i} in a small enterprise?`);
    lines.push(`A) Disable logging on server ${i}`);
    lines.push(`B) Enforce least privilege and MFA for service ${i}`);
    lines.push(`C) Share root credentials across shift ${i}`);
    lines.push(`D) Expose RDP directly to the internet on host ${i}`);
    lines.push('');
    const correctLetter = letters[i % 4];
    answers.push(`${i}. ${correctLetter} - Rationale for question ${i}.`);
  }

  const result = parseStructuredMcqDocument({
    rawText: [...lines, ...answers].join('\n'),
    fileName: 'Year1_50_Questions.docx',
  });

  assert.equal(result.questions.length, 50);
  assert.equal(result.detectedAnswerCount, 50);
  assert.equal(result.title, 'Year 1 Core Cyber Security Mock Exam (50 Questions)');
  assert.equal(result.questions[0].correctIndex, 1); // 1 % 4 = 1 -> B
  assert.equal(result.questions[49].correctIndex, 2); // 50 % 4 = 2 -> C
  assert.equal(result.questions[0].answerDetected, true);
  assert.equal(result.warnings.length, 0);
});

test('detects Word bolded options from mammoth HTML and inline Answer markers', () => {
  const html = `
    <p>Networking Fundamentals Quiz</p>
    <p>1. Which OSI layer handles IP routing?</p>
    <p>A) Layer 2 Data Link</p>
    <p><strong>B) Layer 3 Network</strong></p>
    <p>C) Layer 4 Transport</p>
    <p>D) Layer 7 Application</p>
    <p>2. Which protocol uses port 443?</p>
    <p>A) HTTP</p>
    <p>B) FTP</p>
    <p>C) HTTPS</p>
    <p>D) Telnet</p>
    <p>Answer: C</p>
    <p>Explanation: HTTPS encrypts HTTP traffic over TLS on TCP port 443.</p>
  `;

  const result = parseStructuredMcqDocument({
    rawText: '',
    html,
    fileName: 'networking.docx',
  });

  assert.equal(result.questions.length, 2);
  assert.equal(result.detectedAnswerCount, 2);
  assert.equal(result.questions[0].correctIndex, 1);
  assert.equal(result.questions[0].answerDetected, true);
  assert.equal(result.questions[1].correctIndex, 2);
  assert.equal(result.questions[1].explanation, 'HTTPS encrypts HTTP traffic over TLS on TCP port 443.');
});

test('handles inline options and reports missing answer keys clearly without dropping questions', () => {
  const text = `
    Q1: What does CIA stand for in cyber security?
    A) Confidentiality, Integrity, Availability  B) Control, Identity, Access  C) Cyber, Internet, Auth  D) Code, Input, Audit
    Q2: Which attack uses deceptive emails?
    a) DDoS
    b) *Phishing
    c) SQL Injection
    d) Port Scanning
  `;

  const result = parseStructuredMcqDocument({
    rawText: text,
    fileName: 'quick_check.txt',
  });

  assert.equal(result.questions.length, 2);
  assert.equal(result.questions[0].answerDetected, false);
  assert.equal(result.questions[1].answerDetected, true);
  assert.equal(result.questions[1].correctIndex, 1);
  assert.ok(result.warnings.some((w) => w.includes('1 of 2')));
});
