# Sentinel Brief Firestore Security Specification

## 1. Data Invariants
1. **Zero-PII Pseudonymous Student Records**: Student accounts contain only made-up classroom IDs (`^[A-Z0-9_-]{3,32}$`), cohort labels, credential version integers, and Firebase Auth UIDs. No real names, personal emails, or college MIS identifiers are stored.
2. **Pre-Issued Provisioning Only**: Only the verified Tutor Admin (`rezeqnaim@gmail.com` with `email_verified == true`, or a doc in `/admins/{uid}`) may create, reset, disable, or delete student accounts and directory entries. Students can never self-register accounts or modify their `authUid`, `studentId`, `cohortLabel`, `authVersion`, `status`, or `createdAt`.
3. **Forced First-Login Password Gate**: Students may only update their own active `/studentAccounts/{studentId}` document to clear `mustChangePassword` from `true` to `false` (and refresh `lastLoginAt` / `updatedAt`), strictly verified by `affectedKeys().hasOnly(['mustChangePassword', 'lastLoginAt', 'updatedAt'])`.
4. **Master Gate on Exam Submissions**: An `/examAttempts/{attemptId}` document may only be created by an authenticated student whose `request.auth.uid` matches the active `authUid` stored on `/studentAccounts/{studentId}` (`status == 'active'`). Revoked or password-reset old UIDs lose access synchronously.
5. **Immutable Audit Trail & GDPR Storage Limitation**: Exam attempts cannot be modified by anyone (`allow update: if false`). Only the verified Tutor Admin can list all attempts across students and delete accounts/attempts during GDPR cohort purge.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Student Account Read**: Unauthenticated `get /studentAccounts/Y2CYBER-01` -> DENIED.
2. **Cross-Student Account Snooping**: Student B (`uid-b`) reads `/studentAccounts/Y2CYBER-01` (`authUid: uid-a`) -> DENIED.
3. **Student Collection Enumeration**: Student A runs `list /studentAccounts` or `list /studentDirectory` -> DENIED.
4. **Student Self-Registration**: Student attempts `create /studentAccounts/Y2CYBER-99` -> DENIED.
5. **Shadow / Ghost Field Injection**: Student updates `/studentAccounts/Y2CYBER-01` adding `isAdmin: true` -> DENIED (`affectedKeys().hasOnly(...)` + `isValidStudentAccount`).
6. **Admin Email Spoofing (Unverified)**: Caller with `email == "rezeqnaim@gmail.com"` and `email_verified == false` attempts admin read/write -> DENIED.
7. **Status Tampering by Student**: Student tries to change `status` or `cohortLabel` on `/studentAccounts/Y2CYBER-01` -> DENIED.
8. **Forged Exam Attempt for Another Student**: Student B creates `/examAttempts/att-1` with `studentId: "Y2CYBER-01"` -> DENIED (Master Gate `get(/studentAccounts/Y2CYBER-01).data.authUid != request.auth.uid`).
9. **Revoked / Reset Credential Write**: Old `v1` UID attempts to submit `/examAttempts/att-2` after Tutor reset account to `v2` (`authUid` changed) -> DENIED.
10. **Exam Attempt Grade Tampering**: Student attempts `update /examAttempts/att-1` changing `overallPercent: 100` -> DENIED (`allow update: if false`).
11. **Oversized Payload / Denial-of-Wallet ID Poisoning**: Document ID of 200 chars or `dossierText` > 25,000 chars -> DENIED (`isValidId` & `.size()` limits).
12. **Client Timestamp Forgery**: Creating `/examAttempts/att-3` with backdated `createdAt` != `request.time` -> DENIED.
