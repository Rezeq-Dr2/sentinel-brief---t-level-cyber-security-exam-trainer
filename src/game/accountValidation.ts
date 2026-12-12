/**
 * Pure validation, NCSC password policy, synthetic auth email mapping,
 * and batch temporary credential generation helpers.
 *
 * Constants mirror firebase-blueprint.json & firestore.rules verbatim.
 */

export const STUDENT_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;
export const COHORT_LABEL_MAX_LENGTH = 64;
export const DOSSIER_TEXT_MAX_LENGTH = 45000;
export const SYNTHETIC_EMAIL_DOMAIN = 'sentinel-brief.local';
export const BOOTSTRAPPED_TUTOR_EMAIL = 'rezeqnaim@gmail.com';
export const BOOTSTRAPPED_TUTOR_EMAILS = [
  'rezeqnaim@gmail.com',
  'rezeqnaim@googlemail.com',
] as const;

export function isBootstrappedTutorEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (BOOTSTRAPPED_TUTOR_EMAILS as readonly string[]).includes(normalized);
}

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password123',
  'password1234',
  '1234567890',
  'qwertyuiop',
  'cybersecurity',
  'student1234',
  'letmein123',
  'welcome123',
  'changeme123',
]);

const TEMP_PASSWORD_WORDS = [
  'Amber',
  'Atlas',
  'Beacon',
  'Cipher',
  'Cobalt',
  'Delta',
  'Falcon',
  'Harbor',
  'Kestrel',
  'Lantern',
  'Matrix',
  'Nexus',
  'Orbit',
  'Pebble',
  'Quartz',
  'Raven',
  'Signal',
  'Summit',
  'Timber',
  'Vector',
];

export function normalizeStudentCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

export function isValidStudentCode(code: string): boolean {
  return STUDENT_CODE_PATTERN.test(code);
}

/**
 * Deterministic internal Firebase Auth email for a pre-issued student code + version.
 * Never displayed to students (students only ever type their Student ID).
 */
export function buildStudentAuthEmail(studentId: string, authVersion = 1): string {
  const normalized = normalizeStudentCode(studentId);
  if (!isValidStudentCode(normalized)) {
    throw new Error(`Invalid student code: ${studentId}`);
  }
  const safeVersion = Math.max(1, Math.min(99, Math.floor(authVersion)));
  return `${normalized.toLowerCase()}.v${safeVersion}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

/**
 * Extract Student ID from a signed-in synthetic Firebase Auth email (e.g., y2cyber-01.v1@sentinel-brief.local -> Y2CYBER-01).
 */
export function parseStudentIdFromAuthEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const lower = email.trim().toLowerCase();
  const suffix = `@${SYNTHETIC_EMAIL_DOMAIN}`;
  if (!lower.endsWith(suffix)) return null;
  const localPart = lower.slice(0, -suffix.length);
  const match = localPart.match(/^([a-z0-9_-]+)\.v(\d{1,2})$/);
  if (!match) return null;
  const code = match[1].toUpperCase();
  return isValidStudentCode(code) ? code : null;
}

export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
  strengthLabel: 'Weak' | 'Fair' | 'Strong (NCSC Aligned)';
}

/**
 * Validates a student's newly chosen password against NCSC passphrase guidance:
 * - Minimum 10 characters (encourages 3 random words / passphrases)
 * - Cannot equal the temporary password or contain the student's ID
 * - Rejects common breach-list passwords
 */
export function validateNewStudentPassword(input: {
  newPassword: string;
  confirmPassword: string;
  currentTempPassword?: string;
  studentId: string;
}): PasswordValidationResult {
  const errors: string[] = [];
  const pwd = input.newPassword;
  const normalizedLower = pwd.toLowerCase();
  const idLower = normalizeStudentCode(input.studentId).toLowerCase();

  if (pwd.length < 10) {
    errors.push('Password must be at least 10 characters (NCSC recommends 3 random words).');
  }
  if (pwd.length > 128) {
    errors.push('Password must be 128 characters or fewer.');
  }
  if (COMMON_WEAK_PASSWORDS.has(normalizedLower.replace(/[^a-z0-9]/g, ''))) {
    errors.push('Avoid common dictionary or breached passwords.');
  }
  if (idLower.length >= 3 && normalizedLower.includes(idLower)) {
    errors.push('Password must not contain your Student ID.');
  }
  if (input.currentTempPassword && pwd === input.currentTempPassword) {
    errors.push('Choose a new password different from your tutor-issued temporary password.');
  }
  if (pwd !== input.confirmPassword) {
    errors.push('Passwords do not match.');
  }

  let strengthLabel: PasswordValidationResult['strengthLabel'] = 'Weak';
  if (errors.length === 0) {
    const hasVariety =
      (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd) && /\d/.test(pwd)) || pwd.length >= 14;
    strengthLabel = hasVariety ? 'Strong (NCSC Aligned)' : 'Fair';
  }

  return {
    valid: errors.length === 0,
    errors,
    strengthLabel,
  };
}

/**
 * Generates a readable, cryptographically random one-time temporary password (e.g., "Cobalt-Raven-482").
 */
export function generateTemporaryPassword(): string {
  const bytes = new Uint32Array(3);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 3; i += 1) {
      bytes[i] = Math.floor(Math.random() * 0xffffffff);
    }
  }
  const w1 = TEMP_PASSWORD_WORDS[bytes[0] % TEMP_PASSWORD_WORDS.length];
  let w2 = TEMP_PASSWORD_WORDS[bytes[1] % TEMP_PASSWORD_WORDS.length];
  if (w2 === w1) {
    w2 = TEMP_PASSWORD_WORDS[(bytes[1] + 5) % TEMP_PASSWORD_WORDS.length];
  }
  const num = 100 + (bytes[2] % 900);
  return `${w1}-${w2}-${num}`;
}

export type StudentYearGroup = 'year1' | 'year2';
export type StudentCodeFormat = 'sequential' | 'random';

export interface GeneratedCredentialItem {
  studentId: string;
  temporaryPassword: string;
  cohortLabel: string;
  yearGroup: StudentYearGroup;
}

const UNAMBIGUOUS_ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomUnambiguousSuffix(length = 4): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => UNAMBIGUOUS_ID_ALPHABET[b % UNAMBIGUOUS_ID_ALPHABET.length]).join('');
}

/**
 * Generates a batch of pseudonymous student IDs (sequential or non-enumerable random)
 * paired with unique one-time temporary passwords.
 */
export function buildBatchCredentials(params: {
  prefix: string;
  startNumber: number;
  count: number;
  cohortLabel: string;
  yearGroup?: StudentYearGroup;
  codeFormat?: StudentCodeFormat;
  existingIds?: Set<string>;
}): GeneratedCredentialItem[] {
  const yearGroup: StudentYearGroup = params.yearGroup === 'year1' ? 'year1' : 'year2';
  const codeFormat: StudentCodeFormat = params.codeFormat === 'random' ? 'random' : 'sequential';
  const cleanPrefix = normalizeStudentCode(params.prefix).replace(/[^A-Z0-9_-]/g, '');
  if (cleanPrefix.length < 2 || cleanPrefix.length > 24) {
    throw new Error('Prefix must be 2–24 letters/numbers (e.g., Y1CYBER or Y2CYBER).');
  }
  const count = Math.max(1, Math.min(40, Math.floor(params.count)));
  const start = Math.max(1, Math.min(999, Math.floor(params.startNumber)));
  const defaultCohort = yearGroup === 'year1' ? 'Year 1 T-Level Group A' : 'Year 2 T-Level Group A';
  const cohort = params.cohortLabel.trim().slice(0, COHORT_LABEL_MAX_LENGTH) || defaultCohort;

  const items: GeneratedCredentialItem[] = [];
  const usedInBatch = new Set<string>(params.existingIds);
  let cursor = start;
  let safety = 0;

  while (items.length < count && safety < 1000) {
    safety += 1;
    const suffix =
      codeFormat === 'random'
        ? randomUnambiguousSuffix(4)
        : String(cursor++).padStart(2, '0');
    const studentId = `${cleanPrefix}-${suffix}`.slice(0, 32);

    if (usedInBatch.has(studentId)) continue;
    if (!isValidStudentCode(studentId)) continue;
    usedInBatch.add(studentId);

    items.push({
      studentId,
      temporaryPassword: generateTemporaryPassword(),
      cohortLabel: cohort,
      yearGroup,
    });
  }

  return items;
}

/**
 * Escapes CSV fields safely (including formula-injection guard for Excel/Sheets).
 */
function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds an A4 printable cut-out grid of student sign-in slips (zero PII stored in cloud).
 */
export function buildPrintableHandoutSlipsHtml(
  items: GeneratedCredentialItem[],
  portalUrl = 'https://cyber-t-level.ai.studio/'
): string {
  const cards = items
    .map(
      (item) => `
      <div class="slip">
        <div class="slip-header">
          <span class="brand">SENTINEL BRIEF</span>
          <span class="year">${item.yearGroup === 'year1' ? 'YEAR 1 CORE' : 'YEAR 2 SPECIALISM'}</span>
        </div>
        <div class="cohort">${escapeHtml(item.cohortLabel)}</div>
        <div class="cred-row">
          <span class="label">Student ID:</span>
          <span class="val id">${escapeHtml(item.studentId)}</span>
        </div>
        <div class="cred-row">
          <span class="label">One-Time Password:</span>
          <span class="val pwd">${escapeHtml(item.temporaryPassword)}</span>
        </div>
        <div class="foot">
          <div>Portal: <code>${escapeHtml(portalUrl)}</code></div>
          <div>On first sign-in, set your own 3-word passphrase.</div>
        </div>
      </div>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8" />
<title>Sentinel Brief — Printable A4 Sign-In Slips</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
  h1 { font-size: 14px; margin: 0 0 10px; color: #334155; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .slip { border: 1.5px dashed #64748b; border-radius: 6px; padding: 10px 12px; break-inside: avoid; }
  .slip-header { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; margin-bottom: 4px; }
  .year { color: #0369a1; }
  .cohort { font-size: 11px; color: #475569; margin-bottom: 8px; }
  .cred-row { display: flex; justify-content: space-between; font-size: 12px; padding: 3px 0; border-bottom: 1px solid #e2e8f0; }
  .val { font-family: ui-monospace, monospace; font-weight: 700; }
  .foot { margin-top: 8px; font-size: 10px; color: #475569; line-height: 1.4; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:12px;">
    <button onclick="window.print()" style="padding:6px 12px;font-weight:600;cursor:pointer;">Print A4 Slips</button>
  </div>
  <h1>Sentinel Brief — Student Sign-In Slips (Cut Along Dashed Lines)</h1>
  <div class="grid">${cards}</div>
</body>
</html>`;
}

/**
 * Builds a tutor-only CSV handout sheet for storing securely on the college drive.
 */
export function buildCredentialsCsv(items: GeneratedCredentialItem[]): string {
  const header = [
    'Student_ID',
    'Year_Group',
    'One_Time_Temp_Password',
    'Cohort',
    'Assigned_Student_Name_(Keep_On_College_Drive_Only)',
  ];
  const rows = items.map((item) => [
    csvCell(item.studentId),
    csvCell(item.yearGroup === 'year1' ? 'Year 1' : 'Year 2'),
    csvCell(item.temporaryPassword),
    csvCell(item.cohortLabel),
    csvCell(''),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function truncateDossierForFirestore(text: string): string {
  if (text.length <= DOSSIER_TEXT_MAX_LENGTH) return text;
  const suffix = '\n\n[Truncated to fit 45,000-character Firestore limit]';
  return text.slice(0, DOSSIER_TEXT_MAX_LENGTH - suffix.length) + suffix;
}
