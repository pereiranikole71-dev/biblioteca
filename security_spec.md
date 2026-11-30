# Security Specification — Acervo digital: Rejane de Souza

## 1. Data Invariants
1. **Books (`/books/{bookId}`)**: Publicly readable catalog; ONLY verified regent admins (`isAdmin()`) may create, update, or delete books.
2. **Reviews (`/reviews/{reviewId}`)**: Every review MUST reference an existing book (`exists(/databases/$(database)/documents/books/$(incoming().bookId))`) and carry an integer `rating` in `[1..5]`. Visitors can only create `'Aprovada'` or `'Pendente'` reviews (respecting `/settings/library.moderationMode`), cannot create `'Oculta'` reviews, and cannot update or delete reviews. Public `get`/`list` queries can only read `'Aprovada'` reviews unless `isAdmin()`.
3. **Book Suggestions (`/suggestions/{suggestionId}`)**: Any visitor or student can submit a suggestion with `status == 'Em análise'`, `managerReply == ''`, and `repliedAt == null`. If `isAnonymous == true`, `studentId` MUST be `''` and `displayAuthor` MUST be `'Sugestão Anônima'`. If `isAnonymous == false`, the caller MUST be signed in and `studentId == request.auth.uid`. Only `isAdmin()` can update `status`/`managerReply` or delete suggestions. No PII (`email`) is stored in `/suggestions`.
4. **Student Profiles (`/students/{studentId}`)**: Strict PII isolation — only the owner (`request.auth.uid == studentId`) or `isAdmin()` may read or write `/students/{studentId}`. List queries are restricted to `isAdmin()`.
5. **Admins (`/admins/{adminId}`)**: Only existing admins (`isAdmin()`) or the very first registered user creating both `/admins/{uid}` and the one-time `/settings/adminBootstrap` marker in an atomic batch (when `adminBootstrap` does not yet exist) can write `/admins/{adminId}`.
6. **Settings (`/settings/{settingId}`)**: Only `library` and `adminBootstrap` docs are readable publicly (`allow get: if settingId in ['library', 'adminBootstrap']`); `adminBootstrap` can be created once atomically alongside the first admin and is immutable thereafter (`update, delete: if false`); only `isAdmin()` can update `library`.

## 2. "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated user attempts to create a book in `/books`.
2. Signed-in non-admin student attempts to update book `status` in `/books`.
3. Admin attempts to create a book with a ghost field (`isVerified: true`).
4. Visitor submits a review with `bookId` pointing to a non-existent book.
5. Visitor submits a review with `rating: 6` or `rating: 0`.
6. Visitor attempts to update or delete another user's review.
7. Unauthenticated user attempts to `list` pending/hidden reviews (`where('status', '==', 'Pendente')`).
8. Visitor attempts to submit a suggestion pre-marked `status: 'Aprovada'` or with `managerReply` already populated.
9. Unauthenticated user submits a suggestion with `isAnonymous: false` or spoofed `studentId`.
10. Signed-in student attempts to read another student's profile in `/students/{otherUid}` (PII leak test).
11. Signed-in student attempts to create an admin record in `/admins/{uid}` after `adminBootstrap` exists (privilege escalation).
12. Signed-in non-admin attempts to overwrite or delete `/settings/adminBootstrap` or `/settings/library`.
