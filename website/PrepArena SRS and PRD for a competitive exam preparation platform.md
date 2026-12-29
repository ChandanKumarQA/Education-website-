# PrepArena: Software Requirements Specification and Product Requirements Document

Prepared for Chandan · Version 1.0 (Draft) · 29 December 2026

## Document control

| Item | Detail |
| --- | --- |
| Product | PrepArena (working name, see OQ-02) |
| Platforms | Responsive web, Android, iOS, admin dashboard, REST backend |
| Status | Draft for client review |
| Classification | Confidential |

| Version | Date | Change | Approver |
| --- | --- | --- | --- |
| 1.0 | 29 Dec 2026 | First full draft | Pending |

**Reading conventions.** Priority **M** = mandatory for MVP, **P2** / **P3** = mandatory in that phase, **O** = optional. Requirement IDs are permanent. “Configurable” means editable in the admin panel without a release. Values marked *(default)* are proposed settings that the client can change. Undecided business matters are in Open Questions.

**Screenshot note.** The two reference screenshots were not attached to the brief received. Subscription screens are specified from the written description (sidebar, pass card, expired alert, plan selection, benefits, coupon, purchase button) and need a visual review against the images (OQ-01). No third-party branding, assets or layout may be copied.

## Contents

1. Executive summary and product overview
2. Roles, permissions and functional requirements
3. Student module specifications (web and mobile)
4. Subscription, coupon and payment management
5. Admin panel
6. Question bank and test engine
7. Notifications and analytics
8. User journeys and workflows
9. UI/UX requirements
10. Technical architecture
11. Database design
12. API documentation
13. Security, privacy and non-functional requirements
14. Testing strategy and test cases
15. Deployment and release
16. Timeline and cost estimation
17. Acceptance criteria
18. Risks and dependencies
19. Assumptions and open questions
20. Final deliverables

## 1. Executive summary and product overview

**Vision.** One trustworthy place where an Indian aspirant can discover an exam, learn, practise, take realistic mocks, understand weaknesses and improve, on any device, in English or Hindi.

**Business objectives** (12 months after public launch, targets to be confirmed):

| ID | Objective | Measure |
| --- | --- | --- |
| BO-01 | Acquire students | 2,00,000 registrations |
| BO-02 | Engage | 40,000 MAU; DAU/MAU of at least 20% |
| BO-03 | Monetise | 3% of registered users buy a pass |
| BO-04 | Retain | 35% of expiring passes renew within 30 days |
| BO-05 | Quality | Under 0.5% of attempted questions reported as wrong |

**Target audience.** Aspirants aged roughly 16 to 35, mostly on mid-range Android phones with variable connectivity.

| Persona | Context | Goal | Pain point | Product response |
| --- | --- | --- | --- | --- |
| Priya, 22, first-time SSC aspirant | Tier-3 town, Hindi medium | Learn the pattern | Unsure where to start | Onboarding, free quizzes, Hindi content |
| Arjun, 26, working bank aspirant | 1 to 2 hours at night | Efficient mocks | Little time | Resume, sectional tests, weak-topic practice |
| Meena, 24, repeat railway candidate | Price sensitive | Beat cutoff | Poor feedback | Percentile, topic analytics, coupons |
| Ravi, 35, educator | Teaches Quant | Reach students | Fragmented tools | Teacher console |
| Nisha, content manager | Publishes daily | Accurate content fast | Manual errors | Bulk import, review workflow |

**Supported examinations** (configurable; launch list is OQ-03): SSC (CGL, CHSL, MTS, GD), Banking (IBPS PO/Clerk, SBI PO/Clerk, RBI Assistant), Railways (RRB NTPC, Group D, ALP), State PSCs, UPSC Prelims, Defence (NDA, CDS, AFCAT), Teaching (CTET, state TETs), Police, Engineering recruitment (GATE, SSC JE). Exams are data, not code.

**Functional scope.** Authentication, discovery, coaching (recorded and live), books, notes, tests, quizzes, practice, previous-year papers, current affairs, rank prediction, doubts, referrals, activation codes, teacher training, selections, pass subscriptions, payments, CMS, administration and reporting.

**Technical scope.** Next.js web and admin, Flutter apps, NestJS modular backend, PostgreSQL, Redis, object storage and CDN, managed video, third-party payment, messaging and analytics services.

**Out of scope for version 1:** offline classroom management, AI proctoring, descriptive answer evaluation, marketplace for third-party sellers, job application filing, smart TV apps, international currencies.

**Future enhancements:** AI doubt assistant, adaptive testing, personalised study plans, more Indian languages, typing and descriptive tests, offline test packs, institute (B2B) accounts.

**Assumptions and dependencies** are listed in section 19 and section 18.

## 2. Roles, permissions and functional requirements

### 2.1 Roles

| Role | What the role does | Limits |
| --- | --- | --- |
| Guest | Browse exams, plans, static pages, sample notes; attempt one sample quiz | No saved history, no purchase until login |
| Registered Student | All free content, profile, history, doubts (quota), referrals, purchases | Premium content locked |
| Premium Subscriber | Student plus content covered by active entitlements | Device limit and download rules of the plan |
| Teacher / Educator | Manage own classes, materials, assigned doubts; author questions | Cannot publish questions or see payments |
| Content Manager | Create and publish content, import questions, banners, current affairs | No finance, roles or system settings |
| Question Reviewer | Review, approve, reject, correct questions | Cannot approve own questions |
| Support Executive | Find students, view orders, tickets, reset sessions, request refunds | Cannot approve refunds or edit content |
| Admin | Run operations, users, plans, coupons, refunds, reports | Cannot manage Super Admins or secrets |
| Super Admin | Everything including roles, gateway keys, system configuration | Mandatory 2FA; at least two accounts |

Premium Subscriber is not a stored role: it is a Student with an active entitlement (SUB-030).

### 2.2 RBAC permission matrix

C create, R read, U update, D delete (soft), A approve or publish, own = only own or assigned records, – none.

| Resource | Guest | Student | Premium | Teacher | Content | Reviewer | Support | Admin | Super |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Public catalogue | R | R | R | R | CRUDA | R | R | CRUDA | CRUDA |
| Premium content | – | – | R | R own | CRUDA | R | R | CRUDA | CRUDA |
| Own profile | – | RUD | RUD | RU | RU | RU | RU | RU | RU |
| Student records | – | own | own | R own class | – | – | RU | CRUD | CRUD |
| Questions | – | – | – | CRU own | CRUD | RUA | – | CRUDA | CRUDA |
| Tests | sample R | free R, attempt | all entitled R, attempt | R | CRUDA | R | R | CRUDA | CRUDA |
| Live classes | R schedule | join free | join entitled | CRU own | CRUDA | – | R | CRUDA | CRUDA |
| Doubts | – | CR own | CR own | RU assigned | R | – | RU | CRUD | CRUD |
| Plans and coupons | R public plans | R | R | – | – | – | R | CRUD | CRUD |
| Orders and payments | – | CR own | CR own | – | – | – | R | R | R |
| Refunds | – | request | request | – | – | – | C | CA | CA |
| Notifications | – | R own | R own | C own class | C | – | R | CRUDA | CRUDA |
| Reports | – | own | own | own | content | review | support | all | all |
| Audit logs | – | – | – | – | – | – | – | R | R and export |
| Roles and settings | – | – | – | – | – | – | – | R | CRUD |

- **RBAC-001 (M)** Every API enforces permission server-side using `resource.action` keys; hiding a button is not enforcement.
- **RBAC-002 (M)** Custom roles can be composed from permission keys; system roles cannot be deleted.
- **RBAC-003 (M)** Permission changes take effect within 60 seconds.
- **RBAC-004 (M)** No user may grant a permission they do not hold.
- **RBAC-005 (M)** Audit logs cannot be edited or deleted by any role.

### 2.3 Platform-wide rules

| ID | Rule |
| --- | --- |
| GEN-001 | Timestamps stored in UTC, displayed in IST |
| GEN-002 | Money stored as integer paise, currency INR |
| GEN-003 | Deletes are soft unless privacy erasure applies |
| GEN-004 | Lists paginate: 20 items *(default)*, maximum 100 |
| GEN-005 | Every screen has loading, empty, error and offline states |
| GEN-006 | UI in English and Hindi; content language selectable per item |
| GEN-007 | Locked content shows a lock badge and leads to plans, then returns to the item after purchase |
| GEN-008 | Deep links open the same item on web, Android and iOS |
| GEN-009 | Force-update and maintenance modes are remotely configurable |

## 3. Student module specifications (web and mobile)

All modules apply to web, Android and iOS unless stated. Each lists screens, requirements, validations and failure handling.

### 3.1 Authentication and account

**Screens:** Splash, Onboarding (3 slides), Login, OTP, Email login, Register, Forgot password, Reset password, Select target exams, Profile, Edit profile, Devices, Delete account.

**Flow:** Splash (version and session check) → Onboarding (first launch) → Login or Guest → OTP or credential → new user completes name and target exams → Home.

| ID | Pri | Requirement and business rule |
| --- | --- | --- |
| AUTH-001 | M | Splash lasts at most 2 s on a warm start; checks forced update, maintenance and session |
| AUTH-002 | M | Onboarding is skippable and shown once per install |
| AUTH-003 | M | Mobile OTP login: Indian 10-digit number; new numbers register automatically |
| AUTH-004 | M | OTP: 6 digits, valid 5 minutes, single use, stored hashed; resend after 30 s; max 5 sends per hour and 10 per day per number; 5 wrong tries lock that OTP |
| AUTH-005 | M | Email and password login; email must be verified before password login |
| AUTH-006 | M | Password: 8 to 64 characters with a letter and a digit; breached and common passwords rejected |
| AUTH-007 | M | Google login on web and both apps |
| AUTH-008 | M | Sign in with Apple on iOS, offered alongside Google login to meet App Store guideline 4.8 |
| AUTH-009 | M | Social and OTP accounts with the same verified email or phone are linked after proof of ownership, never silently |
| AUTH-010 | M | Forgot password: emailed link valid 30 minutes, single use; response never reveals whether an account exists |
| AUTH-011 | M | 5 failed password logins in 15 minutes locks password login for 15 minutes |
| AUTH-012 | M | Access token 15 minutes; refresh token 30 days, rotated on use; reuse of an old token revokes the session family |
| AUTH-013 | M | Device limit: default 1 mobile plus 1 web session, configurable per plan; on exceeding, user picks a device to sign out; max 3 device swaps per 30 days |
| AUTH-014 | M | Logout revokes the refresh token and unregisters the push token; “log out all” available |
| AUTH-015 | M | Account deletion in app and on a public web page; re-verify by OTP; warns that the pass is forfeited; 7-day cooling-off, then erase or anonymise; invoices kept as law requires |
| AUTH-016 | M | Profile: name, photo, email, phone, date of birth, state, category (optional), target exams, language; phone or email change needs OTP |
| AUTH-017 | M | Users under 18 need verifiable parental consent before profile data is processed, and receive no behavioural ads (OQ-09) |

| Field | Validation | Error message |
| --- | --- | --- |
| Mobile | ^\[6-9\]\\d{9}$ | Enter a valid 10-digit mobile number |
| OTP | 6 digits | Incorrect code. N attempts left |
| Email | RFC format, max 254, unique | Enter a valid email address |
| Name | 2 to 60 letters, spaces, . ‘ - (any script) | Enter your name |
| Photo | JPG or PNG, max 2 MB | Image must be under 2 MB |
| Referral code | 8 alphanumerics, optional | Code not recognised (registration still continues) |

**Failure cases:** SMS not delivered (offer resend, then voice or email); network loss after OTP submit (idempotent verify); blocked account (show support contact); Apple private relay email accepted.

### 3.2 Home dashboard and search

Order of blocks is admin-configurable: exam switcher, announcements, banners, subscription status, continue learning, popular exams, upcoming exams and live tests, recommended series, recommended material, job notifications, recent activity.

| ID | Pri | Requirement |
| --- | --- | --- |
| HOME-001 | M | Content filtered by selected target exam and language |
| HOME-002 | M | Continue learning shows up to 5 unfinished videos, tests or books, newest first |
| HOME-003 | M | Subscription strip: none (offer), active (expiry date), expiring within 7 days (renew), expired (renew alert) |
| HOME-004 | M | Global search across exams, series, courses, books, notes and articles; min 2 characters, 300 ms debounce, grouped results, typo tolerance, recent searches |
| HOME-005 | P2 | Recommendations from target exam, weak topics and popularity; fall back to popular for new users |
| HOME-006 | M | Job notification: title, organisation, vacancies, dates, eligibility, official source link; expired entries are marked, never silently removed |

Empty search shows suggestions; a failed block shows its own retry without blanking the page.

### 3.3 Super Coaching

Screens: categories, course list, course detail (syllabus, teachers, schedule, price or pass badge), lesson player, notes, doubts, my courses, teacher profile.

| ID | Pri | Requirement |
| --- | --- | --- |
| COACH-001 | P2 | Course: category, exam, language, teachers, modules, lessons, live schedule, access type (free, pass, separate purchase) |
| COACH-002 | P2 | Player: speed 0.5 to 2x, quality auto/240p to 1080p, captions when available, 10 s skip, fullscreen |
| COACH-003 | P2 | Resume position saved every 10 s and on pause, synced across devices |
| COACH-004 | P2 | Lesson complete at 90% watched (unique seconds); course progress = completed required lessons / total |
| COACH-005 | P2 | Timestamped bookmarks, class notes, permitted material downloads, lesson doubt thread |
| COACH-006 | P2 | Video is streamed with expiring signed URLs; offline only inside the app, encrypted, if the plan allows, expiring with the entitlement |

Failures: token expiry mid-playback refreshes silently; revoked access stops at next refresh (max 15 minutes); poor network drops quality before buffering.

### 3.4 Live classes

| ID | Pri | Requirement |
| --- | --- | --- |
| LIVE-001 | P2 | Upcoming list with countdown; reminders 24 h and 15 min before (opt-in) |
| LIVE-002 | P2 | Join enabled 10 minutes before start; access checked at join |
| LIVE-003 | P2 | Chat with slow mode (1 message per 10 s), profanity filter, report, mute, ban |
| LIVE-004 | P2 | Ask-question queue with upvotes; teacher marks answered |
| LIVE-005 | P2 | Polls: 2 to 6 options, one vote each, results revealed by teacher |
| LIVE-006 | P2 | Teacher controls: start, pause, end, screen share, pin message, poll, mute, remove, disable chat |
| LIVE-007 | P2 | Attendance = joined for at least 50% of class duration (configurable) |
| LIVE-008 | P2 | Recording published within 4 hours; replay with chapters; cancellation or reschedule notifies all enrolled |

### 3.5 Books and study materials

| ID | Pri | Requirement |
| --- | --- | --- |
| BOOK-001 | P2 | Library tabs: free, pass, purchased, history; filters by exam and subject |
| BOOK-002 | P2 | Chapter navigation, page jump, zoom, night mode, bookmarks, last page resume |
| BOOK-003 | P2 | Search inside books with a text layer; scanned PDFs are OCR-processed at upload |
| BOOK-004 | P2 | Download only when the item allows it; default is in-app viewing with user watermark |
| BOOK-005 | P2 | Purchased books remain available after pass expiry until their own validity ends |

### 3.6 Test series and test attempt

Types: full mock, sectional, subject, chapter, previous-year mock, daily practice; free or premium.

**Screens:** series list, series detail, instructions, language selection, test interface, palette, section summary, submit confirmation, result, solutions, leaderboard.

| ID | Pri | Requirement |
| --- | --- | --- |
| TEST-001 | M | Instructions show duration, sections, marks, negative marking, rules; a declaration checkbox is required to start |
| TEST-002 | M | Server sets the end time; client timer is display only and re-syncs on each save |
| TEST-003 | M | Controls: Save & Next, Previous, Next, Mark for Review, Clear Response, language switch, palette, report question |
| TEST-004 | M | Palette states: not visited, not answered, answered, marked, answered and marked (shape or icon plus colour) |
| TEST-005 | M | An answered question that is also marked is evaluated *(default, configurable)* |
| TEST-006 | M | Every answer change saved locally at once and synced within 5 s; offline changes queue and replay |
| TEST-007 | M | Submit confirmation shows counts per state and time left |
| TEST-008 | M | Auto-submit at end time even if the app is closed (server job) |
| TEST-009 | M | Resume: within the remaining time; the clock keeps running unless the test is marked pausable (practice only) |
| TEST-010 | M | Only one active device per attempt; a second device takes over after confirmation |
| TEST-011 | M | Sectional timing, section order and optional-section rules configurable per test |
| TEST-012 | M | Negative marking per question or test; unattempted scores zero |
| TEST-013 | M | Question and option order randomised when enabled; passages stay grouped |
| TEST-014 | M | All types in section 6, images with zoom, formulas, English and Hindi |
| TEST-015 | M | Attempts per test configurable (default 2); only the first counts for rank |
| TEST-016 | M | If premium access expires mid-attempt, that attempt can be finished |

### 3.7 Live tests and quizzes

| ID | Pri | Requirement |
| --- | --- | --- |
| LQ-001 | P2 | Scheduled with registration, start and end window, countdown and reminder |
| LQ-002 | P2 | Late entry allowed until the configured cutoff, with reduced time (end is fixed) |
| LQ-003 | P2 | Questions are not delivered before the start time |
| LQ-004 | P2 | Leaderboard: score, then higher accuracy, then less time, then earlier submission |
| LQ-005 | P2 | Real-time board shows top 100 and own rank, refreshed within 5 s; final after window closes |
| LQ-006 | P2 | Result shows score, rank, percentile, accuracy, speed; history of participation |

A server outage during a live test lets an admin extend the window or void the ranking, with notification.

### 3.8 Previous-year papers

PYP-001 (M) Filter by exam, year, shift; question-level filter by subject and topic. PYP-002 (M) Exam simulation uses the original pattern and timer. PYP-003 (M) Practice mode shows answer and explanation after each question. PYP-004 (P2) Watermarked PDF download where the item permits. PYP-005 (M) Source and exam date shown; papers that are memory-based are labelled so.

### 3.9 Study notes

NOTE-001 (M) Exam, subject, topic hierarchy; types: notes, revision, formulas. NOTE-002 (M) Rich text or PDF, with formulas. NOTE-003 (M) Bookmarks, search, recently viewed (last 20). NOTE-004 (M) Free preview of a premium note, then lock. NOTE-005 (M) Updated notes show revision date.

### 3.10 Practice module

| ID | Pri | Requirement |
| --- | --- | --- |
| PRAC-001 | M | Browse by subject, topic, difficulty (easy, medium, hard) |
| PRAC-002 | M | Custom set: exam, topics, difficulty, 5 to 100 questions, timed or untimed |
| PRAC-003 | M | Instant feedback with explanation; bookmark and report |
| PRAC-004 | P2 | Daily practice set; streak counts a day with 10 or more answers |
| PRAC-005 | M | Weak topic: at least 10 attempts and accuracy below 50% (configurable); strong above 75% |
| PRAC-006 | M | Free users limited to 25 practice questions per day (configurable) |

### 3.11 Free quizzes

QUIZ-001 (M) Daily, current affairs, subject and GK quizzes, 5 to 25 questions with timer. QUIZ-002 (M) Instant score and explanations. QUIZ-003 (P2) Daily leaderboard from first attempts only. QUIZ-004 (M) Guests may try one; login is needed to save the result.

### 3.12 Attempted tests

ATT-001 (M) History with date, status, marks, total, accuracy, correct, incorrect, unattempted. ATT-002 (M) Solutions with own answer, correct answer, explanation, time per question. ATT-003 (M) Retake per TEST-015; in-progress attempts show Resume. ATT-004 (P2) Compare with previous attempt, average and topper. ATT-005 (M) Solutions of an already attempted premium test stay viewable after expiry *(default, OQ-11)*.

### 3.13 Rank predictor

| ID | Pri | Requirement |
| --- | --- | --- |
| RANK-001 | P2 | Inputs: exam, year, shift, roll number (optional), marks, category, state if relevant |
| RANK-002 | P2 | Marks validated against the exam’s range and step |
| RANK-003 | P2 | Output: estimated rank range, percentile, expected cutoff range, past cutoffs |
| RANK-004 | P2 | Estimate uses a configured marks distribution blended with submissions; below 500 submissions show a low-confidence label |
| RANK-005 | P2 | Mandatory disclaimer that results are estimates, unofficial and not affiliated with any exam body |
| RANK-006 | P2 | One submission per user per exam shift; editable once; outliers excluded |

### 3.14 GK and current affairs

CA-001 (M) Daily and monthly views; categories: static GK, national, international, economy, science and technology, sports, government schemes. CA-002 (M) Each article has date, source, tags, language and related quiz. CA-003 (M) Filter, search, bookmark, share link. CA-004 (P2) Monthly PDF compilation. CA-005 (M) Corrections are marked with date.

### 3.15 Activate products

| ID | Pri | Requirement |
| --- | --- | --- |
| ACT-001 | P2 | Codes are 12 to 16 characters, random, single or multi use, mapped to a product and validity |
| ACT-002 | P2 | Preview product and validity before confirming |
| ACT-003 | P2 | Errors: invalid, expired, used, already active (offer extension if stackable), not eligible |
| ACT-004 | P2 | 5 failures per hour blocks further tries; history shows code (masked), date, expiry |
| ACT-005 | P2 | Not offered on iOS: Apple forbids own license codes to unlock digital content (guideline 3.1.1) |

### 3.16 Teacher training program

TT-001 (P3) Program page: curriculum, eligibility, schedule, fee if any. TT-002 (P3) Form: name, contact, qualification, subject, experience, resume PDF up to 5 MB, consent. TT-003 (P3) Statuses: Draft, Submitted, Under review, Shortlisted, Selected, Rejected, Withdrawn. TT-004 (P3) Each change notifies; one active application per program.

### 3.17 Refer and earn

| ID | Pri | Requirement |
| --- | --- | --- |
| REF-001 | P2 | Unique code and link per user; share by WhatsApp, system sheet or copy |
| REF-002 | P2 | Stages: Signed up, Qualified (first paid purchase), Rewarded |
| REF-003 | P2 | Reward is non-cash wallet credit after the refund window (7 days); referee gets a welcome coupon |
| REF-004 | P2 | Block self-referral by phone, device and payment instrument; cap 20 rewards per month; suspicious cases held for review |
| REF-005 | P2 | Credits expire after 12 months, usable on web up to 50% of order, no withdrawal *(default, OQ-12)* |

### 3.18 Our selections

SEL-001 (P3) Selected students by exam and year with search and filters. SEL-002 (P3) Stories and testimonials with photo. SEL-003 (P3) Publication requires recorded written consent and verification; withdrawal unpublishes within 48 hours.

### 3.19 Doubt support

| ID | Pri | Requirement |
| --- | --- | --- |
| DOUBT-001 | P2 | Submit subject, topic, text (10 to 2,000 characters) and up to 3 images of 5 MB each |
| DOUBT-002 | P2 | Free quota 2 per day, premium 10 per day (configurable) |
| DOUBT-003 | P2 | Statuses: Open, Assigned, Answered, Reopened, Resolved, Rejected |
| DOUBT-004 | P2 | Auto-assign to least-loaded teacher for the subject; reassign after 12 h; target answer within 24 h |
| DOUBT-005 | P2 | Notification on answer; reopen once; auto-resolve after 72 h; rating 1 to 5 with comment |

## 4. Subscription, coupon and payment management

### 4.1 Pass landing page

Top to bottom: header; status card; plan cards; comparison; benefits; coupon; price summary; sticky purchase button. Web shows a left sidebar with the price summary in a right column; mobile is single column.

| State | What the page shows |
| --- | --- |
| Never subscribed | Value headline, plans, “Get Pass” |
| Active | Plan name, start and expiry date, days left, “Extend” |
| Expiring within 7 days | Amber notice and “Renew” |
| Expired | Red alert “Your pass expired on DD MMM YYYY” and “Renew now” |
| Grace | Payment issue notice and “Update payment” |
| Payment pending | “We are confirming your payment”; purchase button disabled for that plan |

| ID | Pri | Requirement |
| --- | --- | --- |
| SUB-001 | M | Each plan card shows price, struck original price, discount percent, validity and recommended badge (one plan only) |
| SUB-002 | M | Recommended plan preselected; changing plan recalculates totals and revalidates the coupon |
| SUB-003 | M | Discount percent = floor((original − price) ÷ original × 100); original price must be a genuine reference price |
| SUB-004 | M | Summary shows plan price, coupon discount, wallet credit, tax and final payable |
| SUB-005 | M | Final amount is calculated by the server only |

Example: yearly plan, 365 days, original ₹999, price ₹399 (60% off, rounded down). Coupon SAVE10 (10%, max ₹50) gives ₹39.90 off; payable ₹359.10. These are illustrations, not commercial decisions.

### 4.2 Plans and benefits

| Plan field | Type and validation |
| --- | --- |
| Name, description | Required, 3 to 60 and up to 500 characters |
| Price, original price | Paise; price above 0; original at least price |
| Validity days | 1 to 1,095 (monthly 30, quarterly 90, half-yearly 180, yearly 365, custom) |
| Benefits | One or more benefit keys with optional quota |
| Exam access | All, categories or specific exams |
| Device limit, download permission | 1 to 5; none or in-app offline |
| Store product IDs | Apple and Google identifiers |
| Status | Draft, Active, Retired (retired stays valid for owners) |

SUB-010 (M) Price changes create a new plan version; existing orders keep their version. SUB-011 (M) Benefits are configurable entitlement keys: `mock.unlimited`, `pyp`, `series.rankers`, `notes`, `doubt.realtime`, `practice.unlimited`, `livetest.unlimited`, `coaching.premium`. Admins can add labels and combine existing keys; a brand-new kind of gate needs development.

### 4.3 Coupons

| Field | Rule |
| --- | --- |
| Code | 4 to 20 A-Z 0-9, unique, case-insensitive |
| Type and value | Percent 1 to 100, or fixed paise |
| Max discount, min order | Optional, 0 or more |
| Start, expiry | Expiry after start; evaluated in IST |
| Plans, channels | Selected plans; web and/or app where permitted |
| Limits | Total and per user (default 1); first-purchase-only flag |

Validation order and messages: exists and active (“This code is not valid”) → started (“This offer has not started”) → not expired (“This coupon has expired”) → plan applicable (“Not valid for this plan”) → minimum (“Add ₹X more to use this code”) → first purchase (“For first purchase only”) → total limit (“Offer fully redeemed”) → user limit (“You have already used this code”). Success: “SAVE10 applied. You save ₹39.90”.

- CPN-001 (M) One coupon per order.
- CPN-002 (M) Usage is reserved for 15 minutes at order creation, consumed on capture, released on failure.
- CPN-003 (M) Discount never exceeds the price; a zero payable order activates without the gateway.

### 4.4 Payments: web versus mobile

| Channel | Payment method | Notes |
| --- | --- | --- |
| Web | Razorpay checkout: UPI, credit and debit cards, net banking, supported wallets | Own coupons and wallet apply; fee per contract |
| Android | Google Play Billing; optionally User Choice Billing with Razorpay as a second option | Google documents a 4% lower service fee on alternative-billing transactions in India, with enrolment, reporting and compliance duties |
| iOS | Apple In-App Purchase (StoreKit 2) | Digital content used in the app requires IAP (guideline 3.1.1); no Razorpay button, external link or activation code |

Store fees and programmes are changing in several markets; confirm current Google and Apple terms for India before build and again before release. In-app discounts use store offer codes or separate offer products, not the web coupon engine. A pass bought on the web works in the apps (multiplatform rule), and the same plans should also be sold as IAP on iOS.

References: Google Play India billing help (support.google.com/googleplay/android-developer/answer/13306652) and Apple App Review Guidelines section 3.1.

| ID | Pri | Requirement |
| --- | --- | --- |
| PAY-001 | M | Create order server-side with amount, plan version, coupon and idempotency key |
| PAY-002 | M | Verify checkout signature, then confirm by webhook or gateway fetch; client success alone never grants access |
| PAY-003 | M | Webhooks: verify HMAC on raw body, store event ID uniquely, process once, tolerate any order |
| PAY-004 | M | One captured payment per order; extra captures are auto-refunded |
| PAY-005 | M | Pending: poll at 1, 5, 15, 60 minutes and reconcile daily; late success activates and notifies |
| PAY-006 | M | Order expires after 30 minutes unpaid; a late capture is still honoured or refunded |
| PAY-007 | M | Failure shows reason and retry without losing plan or coupon |
| PAY-008 | M | Sequential GST invoice PDF per paid web order; refunds create credit notes; store purchases show store receipts |
| PAY-009 | M | Transaction history: date, order, plan, amount, method, status, invoice |
| PAY-010 | M | Verify Apple and Google purchases server-side and consume their server notifications; acknowledge Google purchases within 3 days |

Order states: Created → Pending → Paid → (Partially) Refunded, or Failed, or Expired.

### 4.5 Subscription lifecycle and access

```mermaid
stateDiagram-v2
  [*] --> Pending: order created
  Pending --> Active: payment verified
  Pending --> Failed: failed or expired
  Active --> Grace: auto-renewal charge fails
  Grace --> Active: retry succeeds
  Grace --> Expired: grace ends
  Active --> Expired: end date passes
  Active --> Revoked: refund or chargeback
  Expired --> Active: new purchase or restore
```

| Event | Rule |
| --- | --- |
| New | Starts at verification; ends start + validity days, at 23:59:59 IST |
| Renewal (one-time) | Days are added after the current end date |
| Auto-renewal | Store subscriptions, or Razorpay mandate on web (P3); RBI e-mandate rules require advance notice and extra authentication above set limits |
| Upgrade | Immediate; unused value = paid × days left ÷ total days, credited against the new plan; stores apply their own proration |
| Downgrade | Takes effect at the end of the current period |
| Cancellation | Stops renewal; access continues to end date |
| Refund | Window 7 days *(default, OQ-06)*; full refund revokes access at once, partial refund per admin decision; Apple and Google refunds are decided by the store |
| Failed renewal and grace | 3 days grace on web *(default)*; store grace as configured; access retained, then removed |
| Restoration | “Restore purchases” revalidates store receipts; web purchases restore by login. A store receipt cannot be moved to a second account without support review |
| Multiple devices | Entitlement belongs to the account; limits follow AUTH-013 |
| History | Every state change is recorded with actor, source and time |

**Granting and revoking access.**

- SUB-030 (M) A verified payment, activation or admin grant writes `entitlements(user, key, scope, starts_at, ends_at, source)`.
- SUB-031 (M) Every premium API checks `starts_at <= now < ends_at` and not revoked, for the item’s exam scope. Clients only mirror the result.
- SUB-032 (M) Grant and revoke invalidate the cache immediately; cache lifetime is at most 60 s. Signed media URLs last at most 15 minutes.
- SUB-033 (M) Expiry is evaluated at request time, so access ends even if background jobs are delayed. Offline files carry an expiry and require an online check every 7 days.
- SUB-034 (M) Reminders at 7, 3 and 1 days before expiry, on the day, and 3 days after.

## 5. Admin panel

Desktop-first web application. The rules below apply to every module; each module entry adds its specifics.

| ID | Common rule (M) |
| --- | --- |
| ADMIN-001 | Every list: search, filters, column sort, pagination (25, 50, 100), saved filters, CSV export where permitted |
| ADMIN-002 | Add, view, edit, soft delete and restore; delete needs confirmation and is blocked while referenced |
| ADMIN-003 | Bulk actions preview the affected count, run as background jobs and return a per-row error report |
| ADMIN-004 | Forms validate on client and server; optimistic locking warns when another user saved first |
| ADMIN-005 | Publishable content follows Draft → In review → Approved → Published → Archived, with scheduling |
| ADMIN-006 | Every change writes an audit record with before and after values |
| ADMIN-007 | Permissions are `module.view`, `.create`, `.edit`, `.delete`, `.publish`, `.export` |

**Roles used below:** SA Super Admin, A Admin, CM Content Manager, QR Question Reviewer, SE Support, T Teacher.

### 5.1 Security, analytics, people and access

| Module | Purpose and screens | Key fields and validation | Operations, filters, bulk | Workflow, permissions, tables |
| --- | --- | --- | --- | --- |
| 1 Login and security | Login, 2FA setup, reset, my sessions | Email, password 12+ characters, TOTP | Revoke session; filter by user, IP | Invite → set password → 2FA; 30-min idle timeout; all staff; users, sessions |
| 2 Dashboard | KPI cards, charts, alerts | Date range, exam, platform | Drill down, export; no edits | Widgets by role; analytics\_daily |
| 3 Students | List, profile with tabs: passes, orders, attempts, devices, tickets | Name, mobile, email, state, status | Filter by exam, pass status, signup date; bulk notify, block, export (A) | Block needs reason; SE view and edit; users, profiles, devices |
| 4 Teachers | List, profile, workload | Bio, subjects, photo, status | Invite, edit, deactivate; filter subject | Reassign classes and doubts first; A; teachers |
| 5 Roles | Role list, permission grid, staff users | Role name unique, permissions | Clone role, bulk assign | RBAC-004; SA edits; roles, permissions, user\_roles |

### 5.2 Academic structure and questions

| Module | Purpose and screens | Key fields and validation | Operations, filters, bulk | Workflow, permissions, tables |
| --- | --- | --- | --- | --- |
| 6 Exams | List, editor, pattern builder | Name, unique slug, category, logo, languages, sections, marks, cutoffs | CRUD, reorder, activate | CM, A; exam\_categories, exams |
| 7 Subjects | List, editor | Name, code unique, exam mapping | CRUD, map in bulk | CM; subjects, exam\_subjects |
| 8 Topics and chapters | Tree editor | Name, subject, parent, order; depth up to 3 | Drag to reorder, merge, move | Merge remaps questions; CM; topics |
| 9 Question bank | List, editor with preview, version history | See section 6 | Filter by exam, subject, topic, difficulty, language, status, author, tag; bulk tag, submit, archive | Draft → review; T, CM; questions and children |
| 10 Import and export | Upload, mapping, validation report, job history | XLSX or CSV template, ZIP of images, max 5,000 rows | Import as drafts, download errors, export filtered set | Row-level errors, duplicate detection; export limited to A; import\_jobs |
| 11 Approval | Review queue, diff view | Decision, comment (required on reject) | Claim, approve, return; bulk approve only after opening each | Author cannot approve; QR; question\_reviews |

### 5.3 Tests and learning content

| Module | Purpose and screens | Key fields and validation | Operations, filters, bulk | Workflow, permissions, tables |
| --- | --- | --- | --- | --- |
| 12 Test series | List, builder | Title, exam, description, price type, thumbnail, order | CRUD, duplicate, reorder; filter exam, status | Publish needs 1+ published test; CM; test\_series |
| 13 Mock tests | Test builder: sections, manual pick or rule-based blueprint, preview | Duration above 0, marks, negatives, attempts, randomise, pausable | Duplicate, rescore, publish | Publish blocks unapproved questions or missing language; CM; tests, sections, test\_questions |
| 14 Live tests | Scheduler, live monitor | Start, end, late cutoff, registration cap | Extend, cancel, finalise | Frozen 1 h before start; CM, A; tests |
| 15 Quizzes | List, builder, daily calendar | Type, date, 5 to 25 questions | Schedule in bulk; filter date, type | One daily quiz per type per date; CM; tests (type quiz) |
| 16 Previous papers | List, builder | Exam, year, shift, source, memory-based flag, PDF | CRUD; filter year, exam | Uniqueness exam+year+shift+paper; CM; pyp\_papers |
| 17 Study notes | List, rich editor | Title, topic, language, body or PDF, access | CRUD, bulk publish | Versioned; CM, T draft; notes |
| 18 Books and PDFs | List, upload, chapter editor | PDF max 200 MB, cover, chapters, download flag, price | CRUD; filter access, subject | Virus scan and OCR before publish; CM; books, chapters, files |
| 19 Video and live classes | Library, upload, class scheduler | Video max 10 GB, teacher, lesson, start time | Upload, replace, schedule, cancel | Uploading → transcoding → ready; CM, T own; videos, live\_classes |
| 20 Courses | List, curriculum builder | Title, exam, teachers, modules, access, price | CRUD, reorder, clone | Publish needs a ready lesson; CM; courses, modules, lessons, enrollments |

### 5.4 Commerce

| Module | Purpose and screens | Key fields and validation | Operations, filters, bulk | Workflow, permissions, tables |
| --- | --- | --- | --- | --- |
| 21 Plans | List, editor, benefit picker | Section 4.2 | Create, version, retire; no hard delete | A; plans, plan\_versions, benefits |
| 22 Coupons | List, editor, usage report | Section 4.3 | Create, pause, bulk generate up to 10,000 | Used codes cannot be edited in value; A; coupons, redemptions |
| 23 Payments | List, detail with gateway timeline | Read-only | Re-verify, export; filter status, method, date, channel | No manual “mark paid”; A view, SE view; payments, webhook\_events |
| 24 Refunds | Queue, detail | Amount up to captured minus refunded, reason | Approve, reject, retry | SE requests → A approves (maker and checker); refunds |
| 25 Orders | List, detail, invoices | Read-only plus notes | Resend invoice, grant or extend entitlement with reason | A; orders, order\_items, invoices, entitlements |

### 5.5 Engagement, support and configuration

| Module | Purpose and screens | Key fields and validation | Operations, filters, bulk | Workflow, permissions, tables |
| --- | --- | --- | --- | --- |
| 26 Doubts | Queue, thread | Assignee, status | Bulk assign, close duplicates; filter subject, age | SLA escalation; T assigned, SE; doubts, doubt\_messages |
| 27 Rank predictor | Exam config, data view | Max marks, step, category cutoffs, distribution file, disclaimer | Enable, recompute, exclude outliers | A; predictor\_configs, submissions |
| 28 Current affairs | Calendar, editor | Date, category, source URL required, language | CRUD, bulk publish, compile PDF | Fact review before publish; CM; articles |
| 29 Banners and ads | List, preview | Image per breakpoint, link, placement, schedule, audience | Reorder, pause | No ads to minors targeted by behaviour; CM, A; banners |
| 30 Push notifications | Composer, segments, history | Title max 65, body max 178, deep link, time | Test send, schedule, cancel | Promotional needs approval; A; campaigns, notifications |
| 31 Referrals | Rules, ledger, fraud queue | Reward, cap, expiry | Hold, approve, reverse | A; referrals, wallet\_ledger |
| 32 Teacher training | Programs, applications | Eligibility, dates, seats | Change status in bulk, export | CM, A; training\_programs, applications |
| 33 Selections | List, editor | Name, exam, year, rank, photo, consent file, proof | CRUD, verify, unpublish | Consent required; CM; selections |
| 34 Customer support | Tickets, canned replies | Category, priority, status, assignee | Merge, assign, escalate | Open → Pending → Resolved → Closed; SE; tickets, messages |
| 35 CMS pages | Page editor | Slug unique, title, body, language | Draft, publish, restore version | Policy pages versioned for consent; CM, A; pages |
| 36 SEO | Meta, redirects, sitemap | Title up to 60, description up to 160, canonical | Bulk edit, import redirects | No redirect loops; CM; seo\_meta, redirects |
| 37 Reports | Report catalogue, scheduler | Range, filters, format | Generate, schedule email | Personal data exports logged; A; report\_jobs |
| 38 Audit logs | Searchable log | Actor, action, object, IP, diff | View, export; no edit | A view, SA export; audit\_logs |
| 39 Application settings | Branding, languages, limits, home layout | Typed values with ranges | Edit, revert | A, SA; settings |
| 40 System configuration | Gateway, SMS, email, storage, feature flags, maintenance, minimum app version | Secrets write-only and masked | Test connection, rotate | SA with 2FA re-prompt; settings, secret manager |

## 6. Question bank and test engine

### 6.1 Question types

| Type | Answer format | Evaluation *(defaults, configurable)* |
| --- | --- | --- |
| Single MCQ | One option | Full or negative |
| Multiple correct | Set of options | All-or-nothing; partial credit optional when no wrong option is chosen |
| True/False | One of two | As single MCQ |
| Numerical | Number | Within tolerance or range |
| Match the following | Pairs | All-or-nothing or per pair |
| Assertion-reason | One of standard options | As single MCQ |
| Passage-based | Group of child questions | Each child scored separately |
| Image-based | Any of the above with images | As the base type; alt text required |

### 6.2 Question record

Question ID (e.g. Q-SSC-000123), type, exam(s), subject, topic, difficulty, language translations, stem, options, correct answer, default marks and negative marks, explanation, source, tags, group (passage), status, reviewer and review status, version, author, timestamps.

- QB-001 (M) Publishing requires stem, valid answer, explanation, subject, topic, difficulty.
- QB-002 (M) Editing a published question creates a new version; attempts keep the version served.
- QB-003 (M) Near-duplicate warning on save and import.
- QB-004 (M) Student error reports go to the review queue; 5 reports flag the question as urgent.
- QB-005 (M) Status: Draft, In review, Changes requested, Approved, Published, Retired.

### 6.3 Generation, submission and scoring

- ENG-001 (M) Fixed tests use a chosen list; blueprint tests specify counts by subject, topic and difficulty, and are generated at publish time so all candidates get the same set.
- ENG-002 (M) Order is shuffled with a stored per-attempt seed, so resume and solutions match.
- ENG-003 (M) Answer saves carry a client sequence number; the server ignores older sequences (safe replay).
- ENG-004 (M) Answer keys are never sent to the client before submission in exam mode.
- ENG-005 (M) Submit is idempotent; late saves are accepted only within a 10 s network grace using server receipt time. Offline answers that arrive later are stored for audit, not scored.
- ENG-006 (M) Score = Σ marks(correct) − Σ negative(wrong). Total may be negative unless configured to floor at zero.
- ENG-007 (M) Accuracy = correct ÷ attempted × 100; speed = attempted ÷ minutes used.
- ENG-008 (M) Rank = 1 + candidates ranked higher using LQ-004 order. Percentile = candidates with a lower score ÷ total × 100.
- ENG-009 (M) Result within 5 s for 95% of submissions; rank may be provisional and refreshes.
- ENG-010 (M) Key correction triggers a logged rescore with options: give marks to all, accept several answers, or drop the question; affected users are notified.
- ENG-011 (M) Sectional cutoffs and normalisation across shifts are configurable per exam; normalisation formula is OQ-10.

**Worked example.** 100 questions, +2 / −0.5. 70 correct, 20 wrong, 10 blank: score = 140 − 10 = 130/200; accuracy = 70/90 = 77.8%. With 9,000 of 10,000 candidates below 130, percentile = 90.

**Leaderboard.** Redis sorted sets hold first attempts; the composite key orders score, accuracy, time and submission. PostgreSQL remains the source of truth and can rebuild the board. Display name and city only, with an opt-out.

## 7. Notifications and analytics

### 7.1 Notification matrix

| Event | Push | SMS | Email | In-app | Class |
| --- | --- | --- | --- | --- | --- |
| OTP | – | Yes | fallback | – | Essential |
| New exam or job | Yes | – | digest | Yes | Optional |
| New test | Yes | – | – | Yes | Optional |
| Live class reminder | Yes | – | – | Yes | Optional |
| Pass expiry | Yes | Yes | Yes | Yes | Service |
| Payment and refund | Yes | Yes | Yes | Yes | Essential |
| Coupon and promotion | Yes | consent | consent | Yes | Marketing |
| Result announced | Yes | – | Yes | Yes | Service |
| Doubt reply | Yes | – | – | Yes | Service |
| Current affairs | Yes | – | digest | Yes | Optional |

- NOTIF-001 (M) Preferences per category and channel; essential messages cannot be disabled.
- NOTIF-002 (M) Quiet hours 22:00 to 08:00 IST for marketing; at most 2 marketing pushes per day.
- NOTIF-003 (M) Commercial SMS uses DLT-registered headers and templates under TRAI rules; email has one-click unsubscribe.
- NOTIF-004 (M) Admin can target segments, schedule, test, cancel, and see sent, delivered, opened, failed.
- NOTIF-005 (M) Dedup key per event and user; retry 3 times with backoff; invalid push tokens removed.

### 7.2 Analytics and reporting

**Student (AN-001, M):** tests attempted, average marks, accuracy, speed, subject and topic performance, weak areas, 30/90-day trend, rank and percentile.

| Business metric (AN-002, M) | Definition |
| --- | --- |
| Registered users | Verified, not deleted |
| DAU / MAU | Unique users with a meaningful event per IST day / rolling 30 days |
| New, active, expired passes | By first activation, currently entitled, ended without renewal |
| Revenue | Captured minus refunds, shown gross and net of tax and fees |
| Refund rate | Refunded orders ÷ paid orders |
| Coupon usage | Redemptions, discount given, revenue per code |
| Conversion | Paid users ÷ registered in cohort |
| Course sales and test participation | Orders per course; unique attemptees and completion rate |

Operational dashboards refresh within 15 minutes; financial reports reconcile daily with gateway and store statements.

## 8. User journeys and workflows

### 8.1 Guest to Premium

```mermaid
flowchart TD
  A[Open app or site] --> B[Browse as guest]
  B --> C[Tap locked test]
  C --> D[Login by OTP or social]
  D --> E[Pass page]
  E --> F[Select plan and coupon]
  F --> G{Platform}
  G -->|Web| H[Razorpay]
  G -->|Android| I[Play or alternative billing]
  G -->|iOS| J[Apple IAP]
  H --> K[Server verification]
  I --> K
  J --> K
  K -->|Success| L[Grant entitlement and return to test]
  K -->|Pending| M[Show confirming and reconcile]
  K -->|Failed| N[Show reason and retry]
```

### 8.2 Test attempt

```mermaid
sequenceDiagram
  participant S as Student app
  participant API
  participant DB
  participant Q as Worker
  S->>API: Start attempt
  API->>DB: Check entitlement, set end time
  API-->>S: Questions without keys
  loop Each answer
    S->>API: Save answer with sequence number
    API->>DB: Upsert
  end
  S->>API: Submit (or timeout job)
  API->>Q: Evaluate
  Q->>DB: Result and leaderboard
  API-->>S: Score, rank, solutions
```

### 8.3 Content publishing

```mermaid
flowchart LR
  A[Author draft] --> B[Submit]
  B --> C{Reviewer}
  C -->|Return| A
  C -->|Approve| D[Schedule]
  D --> E[Published]
  E --> F[Error report]
  F --> C
```

Other key journeys: **Doubt:** submit → auto-assign → answer → notify → rate or reopen. **Refund:** request → eligibility check → admin approval → gateway refund → revoke entitlement → credit note. **Referral:** share → signup → first purchase → 7-day hold → reward.

## 9. UI/UX requirements

### 9.1 Design system

Original identity; contrast must meet WCAG 2.1 AA.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| Primary | #4338CA | #A5B4FC | Actions, active navigation |
| Accent | #0F766E | #5EEAD4 | Pass and benefits |
| Success | #15803D | #86EFAC | Correct, paid |
| Warning | #B45309 | #FCD34D | Expiring, marked |
| Danger | #B91C1C | #FCA5A5 | Expired, wrong |
| Background / surface | #F8FAFC / #FFFFFF | #0F172A / #1E293B | Page / cards |
| Text / muted | #0F172A / #475569 | #F1F5F9 / #94A3B8 | Content |

| Element | Specification |
| --- | --- |
| Typography | Inter with Noto Sans Devanagari; 24/20/16/14/12; body minimum 14 px; respects system font scaling |
| Spacing and shape | 4 px grid; radius 8 (controls), 12 (cards) |
| Icons | One licensed or open set (e.g. Lucide or Material Symbols), 20/24 px |
| Buttons | Primary, secondary, text, destructive; touch target 48 dp; loading state blocks double taps |
| Forms | Visible labels, inline errors on blur, correct keyboard type, autofill and OTP autofill |
| Cards | Test, course, plan, note, notification cards with one primary action |
| Dialogs | Required for submit test, delete, logout all, cancel subscription; destructive button labelled with the verb |
| Messages | Toast 4 s for success; persistent banner for blocking problems |
| Loading | Skeletons for lists; spinner only for short actions |
| Empty | Illustration (original), reason, next action |
| Error | Plain message, retry, support reference ID |
| Themes | Light, dark, system default |
| Accessibility | Screen reader labels, keyboard navigation, focus rings, no colour-only meaning, captions where available |

### 9.2 Navigation and breakpoints

- **Web sidebar:** Home, Super Coaching, Test Series, Live Tests, Practice, Free Quizzes, Previous Papers, Study Notes, Books, Current Affairs, Attempted Tests, Rank Predictor, Pass, Doubts, Refer and Earn, Activate Product, Teacher Training, Our Selections. Grouped under Learn, Practise, Me.
- **Mobile bottom bar:** Home, Courses, Tests, Pass, Profile. Everything else in the drawer.
- **Breakpoints:** under 600 px single column and drawer; 600 to 1023 px two columns and icon rail; 1024 px and above full sidebar; 1440 px and above max content width 1280.

### 9.3 Platform specifics

| Surface | Requirements |
| --- | --- |
| Website | SEO pages server-rendered; test player full screen with right palette; leave-page warning during test; keyboard shortcuts |
| Android | Material 3 behaviour, system back handling, confirm on back during test, FLAG\_SECURE on protected content, Android version floor set at build (proposed API 24+) |
| iOS | Human Interface conventions, swipe back (disabled in test), safe areas, Sign in with Apple, proposed iOS 15+ |
| Admin | Collapsible sidebar by module group, dense tables, sticky action bar, breadcrumb, preview as student; minimum 1280 px |

### 9.4 Screen-by-screen descriptions

| Screen | Layout, top to bottom | Primary action → next | Empty or error |
| --- | --- | --- | --- |
| Splash | Logo, progress | Auto → onboarding or home | Update or maintenance block |
| Onboarding | 3 illustrations, dots, skip | Get started → login | – |
| Login | Mobile field, social buttons, email link, guest | Send OTP → OTP | Inline error |
| OTP | 6 boxes, timer, resend, edit number | Verify → exam select or home | Attempts left |
| Home | Exam switcher, blocks of 3.2 | Block item → detail | Per-block retry |
| Catalogue lists | Search, filter chips, cards | Card → detail | “No items for this filter” with reset |
| Series detail | Header, progress, tabs by type, test rows | Start / Resume / Unlock | Coming soon |
| Instructions | Rules table, language, declaration | Start → player | Start failed, retry |
| Test player | Timer and section tabs, question, options, action bar, palette drawer | Submit → summary dialog | Offline banner, answers saved |
| Result | Score, rank, percentile, section table, topic bars | Solutions | “Ranking in progress” |
| Solutions | Filters (wrong, skipped), question, explanation | Bookmark, report | – |
| Course player | Video, tabs: lessons, notes, doubts | Next lesson | Playback error with retry |
| Live room | Video, chat, poll, question queue | Send, vote | Waiting room, reconnecting |
| PDF reader | Page, chapter drawer, search | Bookmark | File unavailable |
| Pass | See 4.1 | Buy → checkout | Plans failed to load |
| Payment status | Status icon, order ID, next step | Continue learning or retry | Pending with refresh |
| Profile | Avatar, pass card, history, settings, devices | Edit | – |
| Notifications | Grouped by day, unread dots | Open deep link | “You are all caught up” |

UI design deliverable: clickable Figma prototype in both themes, approved before development of each phase.

## 10. Technical architecture

### 10.1 Options and decision

| Layer | Options compared | Chosen | Reason |
| --- | --- | --- | --- |
| Web and admin | Next.js, Angular, Nuxt | Next.js + TypeScript + Tailwind | SEO rendering, hiring pool, shared types with backend |
| Mobile | Native Kotlin + Swift, React Native, Flutter | Flutter | One codebase for both stores; good custom UI. Native costs roughly two mobile teams |
| Backend | NestJS, Spring Boot, Django | NestJS modular monolith + workers | Structured modules, one language with web; split services later if load requires |
| Database | PostgreSQL, MySQL, MongoDB | PostgreSQL | Transactions for money, JSONB for question content |
| Cache and queue | Redis; RabbitMQ; SQS | Redis + BullMQ | Sessions, rate limits, leaderboards, jobs |
| Storage and CDN | S3 + CloudFront, GCS, Cloudflare R2 | S3 + CloudFront, Mumbai region | Mature signed access, Indian region |
| VOD | AWS MediaConvert, Mux, Bunny Stream, VdoCipher | Managed DRM video provider (VdoCipher or equivalent, after proof of concept) | DRM and anti-download without building it |
| Live | Amazon IVS, LiveKit, Zoom SDK | Amazon IVS (one-to-many) + own chat and polls | Low operations; LiveKit if two-way audio is needed |
| Authentication | Own, Firebase Auth, Auth0 | Own service; Google and Apple OIDC | Cost and control of device sessions |
| Payments | Razorpay, Cashfree, PayU | Razorpay + store billing | Broad Indian methods |
| Push | FCM, OneSignal | FCM (APNs through FCM) | Standard |
| Email / SMS | SES, SendGrid; MSG91, Gupshup | SES; MSG91 | Cost and DLT support |
| Search | PostgreSQL FTS, OpenSearch, Meilisearch | PostgreSQL FTS at MVP, Meilisearch from P2 | Start simple, add typo tolerance |
| Analytics | Firebase, GA4, PostHog | Firebase/GA4 + own event tables | No behavioural tracking of minors |
| Logs and monitoring | CloudWatch, Grafana stack, Sentry, Datadog | CloudWatch + Sentry + Grafana | Cost effective |
| Backup | RDS snapshots, PITR, cross-region copy | All three | Meets NFR-009 |

### 10.2 Architecture

```mermaid
flowchart TB
  subgraph Clients
    W[Next.js web]
    M[Flutter Android and iOS]
    AD[Admin web]
  end
  W & M & AD --> CDN[CDN and WAF]
  CDN --> LB[Load balancer]
  LB --> API[NestJS API instances]
  LB --> WS[Realtime gateway]
  API --> PG[(PostgreSQL + read replica)]
  API --> R[(Redis)]
  WS --> R
  R --> WK[Workers: scoring, notifications, imports, reconciliation]
  WK --> PG
  API --> S3[(Object storage)]
  M & W --> V[Video and live provider]
  API --> PAY[Razorpay, Apple, Google]
  WK --> MSG[FCM, SES, SMS]
```

Backend modules: identity, catalogue, content, assessment, commerce, entitlement, engagement, support, reporting, admin. Modules talk through defined interfaces so assessment can be separated first if load demands.

## 11. Database design

**Conventions for every table** unless noted: `id UUID PK`, `created_at TIMESTAMPTZ NOT NULL`, `updated_at TIMESTAMPTZ NOT NULL`; soft-deletable tables add `deleted_at TIMESTAMPTZ`. Money is `BIGINT` paise. `FK` means foreign key to that table’s id; every FK is indexed. `UQ` unique, `IX` index.

### 11.1 Identity and access

| Table | Columns and types | Keys, constraints, indexes |
| --- | --- | --- |
| users | mobile VARCHAR(15), email CITEXT, password\_hash TEXT, status VARCHAR(20) \[active, blocked, pending\_delete, deleted\], mobile\_verified BOOL, email\_verified BOOL, last\_login\_at TIMESTAMPTZ | UQ mobile, UQ email; IX status, created\_at |
| profiles | user\_id FK users, name VARCHAR(60), dob DATE, state VARCHAR(40), category VARCHAR(20), language CHAR(2), photo\_key TEXT, guardian\_consent\_at TIMESTAMPTZ | UQ user\_id |
| user\_identities | user\_id FK, provider VARCHAR(10), subject TEXT | UQ (provider, subject) |
| devices | user\_id FK, device\_key TEXT, platform VARCHAR(10), push\_token TEXT, last\_seen\_at, revoked\_at | UQ (user\_id, device\_key) |
| sessions | user\_id FK, device\_id FK devices, refresh\_hash TEXT, family\_id UUID, expires\_at, revoked\_at | UQ refresh\_hash; IX user\_id |
| otp\_requests | destination VARCHAR(254), code\_hash TEXT, purpose VARCHAR(20), attempts SMALLINT, expires\_at, used\_at | IX (destination, created\_at) |
| roles / permissions | name, is\_system BOOL / key VARCHAR(80) | UQ name, UQ key |
| role\_permissions / user\_roles | role\_id, permission\_id / user\_id, role\_id | Composite PK |
| teachers | user\_id FK, bio TEXT, subjects UUID\[\], status | UQ user\_id |
| consents | user\_id FK, type VARCHAR(30), version VARCHAR(10), granted BOOL, source | IX (user\_id, type) |

### 11.2 Academic and assessment

| Table | Columns and types | Keys, constraints, indexes |
| --- | --- | --- |
| exam\_categories | name, slug, sort INT | UQ slug |
| exams | category\_id FK, name, slug, status, pattern JSONB | UQ slug |
| subjects / exam\_subjects | name, code / exam\_id, subject\_id | UQ code / composite PK |
| topics | subject\_id FK, parent\_id FK topics, name, sort | IX (subject\_id, parent\_id) |
| questions | code VARCHAR(20), type VARCHAR(20), subject\_id FK, topic\_id FK, difficulty SMALLINT, status VARCHAR(20), current\_version INT, group\_id FK question\_groups, author\_id FK users | UQ code; IX (topic\_id, difficulty, status) |
| question\_groups | passage JSONB, language\_map JSONB | – |
| question\_versions | question\_id FK, version INT, content JSONB (per language), answer JSONB, explanation JSONB, marks NUMERIC(5,2), negative NUMERIC(5,2), reviewer\_id FK, review\_status | UQ (question\_id, version) |
| question\_exams | question\_id, exam\_id | Composite PK |
| question\_reviews / question\_reports | question\_id FK, user\_id FK, decision or reason, comment, status | IX status |
| test\_series | exam\_id FK, title, access VARCHAR(10), status | IX (exam\_id, status) |
| tests | series\_id FK, type VARCHAR(20), title, duration\_s INT, total\_marks NUMERIC, starts\_at, ends\_at, max\_attempts SMALLINT, settings JSONB, access, status | IX (series\_id, status), IX starts\_at |
| test\_sections | test\_id FK, name, duration\_s, sort, cutoff | IX test\_id |
| test\_questions | section\_id FK, question\_version\_id FK, sort, marks, negative | UQ (section\_id, question\_version\_id) |
| attempts | test\_id FK, user\_id FK, attempt\_no SMALLINT, status \[in\_progress, submitted, evaluated, voided\], seed BIGINT, started\_at, ends\_at, submitted\_at, device\_id FK | UQ (test\_id, user\_id, attempt\_no); IX (status, ends\_at) |
| attempt\_answers | attempt\_id FK, question\_version\_id FK, answer JSONB, marked BOOL, time\_ms INT, client\_seq INT, is\_correct BOOL, marks NUMERIC | PK (attempt\_id, question\_version\_id); partition by month |
| results | attempt\_id FK, score, correct, wrong, skipped, accuracy, time\_s, rank INT, percentile, breakdown JSONB | UQ attempt\_id; IX score |
| pyp\_papers | test\_id FK, exam\_id FK, year, shift, source, memory\_based BOOL, file\_key | UQ (exam\_id, year, shift, test\_id) |
| practice\_answers | user\_id FK, question\_version\_id FK, correct BOOL, time\_ms | IX (user\_id, created\_at) |
| topic\_stats | user\_id, topic\_id, attempted, correct, time\_ms | PK (user\_id, topic\_id) |

### 11.3 Content, courses and support

| Table | Columns and types | Keys, constraints, indexes |
| --- | --- | --- |
| courses / modules / lessons | exam\_id, title, access, status, price / course\_id, title, sort / module\_id, title, type, video\_id, material\_key | IX parent and sort |
| videos | provider\_ref TEXT, duration\_s, status, captions JSONB | UQ provider\_ref |
| live\_classes | course\_id FK, teacher\_id FK, starts\_at, duration\_s, status, channel\_ref, recording\_video\_id | IX (starts\_at, status) |
| enrollments / lesson\_progress | user\_id, course\_id / user\_id, lesson\_id, position\_s, watched\_s, completed\_at | UQ pair |
| attendance / chat\_messages / polls / poll\_votes | live\_class\_id, user\_id, seconds, text, options JSONB | UQ (poll\_id, user\_id) |
| notes / books / book\_chapters | topic\_id, title, language, body or file\_key, access, status / title, price, validity\_days / book\_id, title, page | FTS GIN on title and body |
| articles | category, title, body, language, source\_url, published\_on, status | IX (category, published\_on) |
| bookmarks | user\_id, object\_type, object\_id, position JSONB | UQ (user\_id, object\_type, object\_id) |
| doubts / doubt\_messages | user\_id, subject\_id, topic\_id, assignee\_id, status, rating / doubt\_id, sender\_id, body, attachments JSONB | IX (status, assignee\_id) |
| tickets / ticket\_messages | user\_id, category, priority, status / ticket\_id, body | IX status |

### 11.4 Commerce and engagement

| Table | Columns and types | Keys, constraints, indexes |
| --- | --- | --- |
| plans / plan\_versions | name, status, recommended / plan\_id, version, price, original\_price, validity\_days, device\_limit, downloads BOOL, exam\_scope JSONB, apple\_product\_id, google\_product\_id | UQ (plan\_id, version) |
| benefits / plan\_benefits | key, label / plan\_version\_id, benefit\_id, quota | UQ key |
| coupons / coupon\_plans | code, type, value, max\_discount, min\_amount, starts\_at, ends\_at, total\_limit, user\_limit, first\_only, status | UQ code |
| coupon\_redemptions | coupon\_id, user\_id, order\_id, state \[reserved, used, released\], discount | UQ order\_id; IX (coupon\_id, user\_id) |
| orders / order\_items | user\_id, status, subtotal, discount, wallet\_used, tax, total, channel, idempotency\_key / order\_id, product\_type, product\_ref, price | UQ (user\_id, idempotency\_key) |
| payments | order\_id FK, provider, provider\_order\_id, provider\_payment\_id, method, amount, status | UQ (provider, provider\_payment\_id) |
| transactions | payment\_id, type \[charge, refund, chargeback\], amount, at | IX payment\_id |
| webhook\_events | provider, event\_id, payload JSONB, processed\_at, error | UQ (provider, event\_id) |
| refunds | payment\_id, amount, reason, status, requested\_by, approved\_by, provider\_ref | IX status |
| invoices | order\_id, number, type \[invoice, credit\_note\], file\_key | UQ number |
| subscriptions | user\_id, plan\_version\_id, status, starts\_at, ends\_at, grace\_ends\_at, auto\_renew, channel, store\_ref | IX (user\_id, status), IX ends\_at |
| entitlements | user\_id, key, scope JSONB, starts\_at, ends\_at, source\_type, source\_id, revoked\_at | IX (user\_id, key, ends\_at) |
| activation\_codes / activations | code\_hash, product, validity\_days, max\_uses, expires\_at / code\_id, user\_id | UQ code\_hash, UQ (code\_id, user\_id) |
| referrals / referral\_codes | referrer\_id, referee\_id, status, reward / user\_id, code | UQ referee\_id, UQ code |
| wallet\_ledger | user\_id, amount (signed), reason, ref, expires\_at | Append-only |

### 11.5 Operations

| Table | Columns and types | Keys |
| --- | --- | --- |
| notifications / campaigns / preferences | user\_id, category, title, body, deep\_link, read\_at, dedup\_key / segment JSONB, scheduled\_at, status / user\_id, category, channel, enabled | UQ (user\_id, dedup\_key) |
| banners / pages / seo\_meta / redirects / settings | placement, image\_key, link, window / slug, version, body / path, title / from, to / key, value JSONB | UQ slug, path, key |
| training\_programs / applications | title, dates, status / program\_id, user\_id, form JSONB, status | UQ (program\_id, user\_id) |
| selections | name, exam\_id, year, rank, photo\_key, consent\_key, verified\_by, status | IX (exam\_id, year) |
| predictor\_configs / predictor\_submissions | exam\_id, config JSONB / user\_id, config\_id, marks, category, state | UQ (user\_id, config\_id) |
| import\_jobs / report\_jobs / analytics\_daily | type, status, file\_key, errors JSONB / date, metric, value | IX status, date |
| audit\_logs | actor\_id, action, object\_type, object\_id, before JSONB, after JSONB, ip INET | Append-only; IX (object\_type, object\_id), created\_at |

### 11.6 ER diagram (core entities)

```mermaid
erDiagram
  USERS ||--|| PROFILES : has
  USERS ||--o{ SESSIONS : opens
  USERS }o--o{ ROLES : assigned
  EXAMS }o--o{ SUBJECTS : covers
  SUBJECTS ||--o{ TOPICS : contains
  TOPICS ||--o{ QUESTIONS : classifies
  QUESTIONS ||--o{ QUESTION_VERSIONS : versions
  EXAMS ||--o{ TEST_SERIES : offers
  TEST_SERIES ||--o{ TESTS : groups
  TESTS ||--o{ TEST_SECTIONS : has
  TEST_SECTIONS ||--o{ TEST_QUESTIONS : lists
  QUESTION_VERSIONS ||--o{ TEST_QUESTIONS : used_in
  USERS ||--o{ ATTEMPTS : makes
  TESTS ||--o{ ATTEMPTS : receives
  ATTEMPTS ||--o{ ATTEMPT_ANSWERS : stores
  ATTEMPTS ||--o| RESULTS : produces
  PLANS ||--o{ PLAN_VERSIONS : versions
  USERS ||--o{ ORDERS : places
  ORDERS ||--o{ PAYMENTS : paid_by
  PAYMENTS ||--o{ REFUNDS : refunded_by
  COUPONS ||--o{ COUPON_REDEMPTIONS : redeemed
  ORDERS ||--o| COUPON_REDEMPTIONS : uses
  PLAN_VERSIONS ||--o{ SUBSCRIPTIONS : sold_as
  USERS ||--o{ SUBSCRIPTIONS : holds
  USERS ||--o{ ENTITLEMENTS : granted
  COURSES ||--o{ MODULES : has
  MODULES ||--o{ LESSONS : has
  USERS ||--o{ DOUBTS : raises
```
