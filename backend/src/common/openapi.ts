export function buildOpenApiSpec() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'EngineersGuru Competitive Exam Platform API',
      version: '1.0.0',
      description:
        'Shared REST API for EngineersGuru Website, Android/iOS Flutter Apps, and Admin Panel. All monetary amounts are integer paise (INR). Timestamps are UTC.',
    },
    servers: [{ url: '/api/v1' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
    paths: {
      '/health': { get: { summary: 'Database and service health check', tags: ['System'] } },
      '/system/integrations': { get: { summary: 'Status of external credentials and integrations', tags: ['System'] } },
      '/home': { get: { summary: 'Personalized student/guest home dashboard payload', tags: ['Catalogue'] } },
      '/search': { get: { summary: 'Global search across exams, series, courses, notes, books, current affairs', tags: ['Catalogue'] } },
      '/auth/register': { post: { summary: 'Register student account with password policy & optional referral', tags: ['Auth'] } },
      '/auth/login': { post: { summary: 'Email/password login with 5-attempt lockout', tags: ['Auth'] } },
      '/auth/otp/request': { post: { summary: 'Request 6-digit Indian mobile OTP (5/hr, 10/day)', tags: ['Auth'] } },
      '/auth/otp/verify': { post: { summary: 'Verify OTP and issue access + refresh tokens', tags: ['Auth'] } },
      '/auth/refresh': { post: { summary: 'Rotate refresh token with family reuse detection', tags: ['Auth'] } },
      '/auth/logout': { post: { summary: 'Revoke refresh token & device push token', tags: ['Auth'] } },
      '/auth/logout-all': { post: { summary: 'Sign out of all devices', security: [{ bearerAuth: [] }], tags: ['Auth'] } },
      '/auth/forgot-password': { post: { summary: 'Non-enumerating password reset request', tags: ['Auth'] } },
      '/auth/reset-password': { post: { summary: 'Complete password reset using single-use token', tags: ['Auth'] } },
      '/auth/devices': { get: { summary: 'List active user devices', security: [{ bearerAuth: [] }], tags: ['Auth'] } },
      '/auth/delete-account': { post: { summary: 'Schedule 7-day cooling-off account deletion', security: [{ bearerAuth: [] }], tags: ['Auth'] } },
      '/pass/plans': { get: { summary: 'List active Pass plans, versions, benefits, GST config', tags: ['Pass & Billing'] } },
      '/pass/me': { get: { summary: 'Get subscription state (never/active/expiring/expired/grace/pending)', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/pass/coupons/validate': { post: { summary: 'Validate coupon against plan and user limits', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/pass/orders': { post: { summary: 'Create idempotent server-priced Pass order (Razorpay)', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/pass/payments/verify': { post: { summary: 'Verify Razorpay checkout HMAC signature and activate entitlement', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/pass/webhooks/razorpay': { post: { summary: 'Idempotent raw-body HMAC webhook handler', tags: ['Pass & Billing'] } },
      '/pass/transactions': { get: { summary: 'Student Pass transaction & invoice history', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/pass/invoices/{id}': { get: { summary: 'Retrieve invoice details', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/activate/preview': { post: { summary: 'Preview activation code product & validity', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/activate/redeem': { post: { summary: 'Redeem activation code (5 failures/hr limit)', security: [{ bearerAuth: [] }], tags: ['Pass & Billing'] } },
      '/exams/categories': { get: { summary: 'List exam categories', tags: ['Exams'] } },
      '/exams': { get: { summary: 'List active competitive exams', tags: ['Exams'] } },
      '/exams/{slug}': { get: { summary: 'Exam details, series, subjects, PYP papers', tags: ['Exams'] } },
      '/tests/{id}/instructions': { get: { summary: 'Test instructions and entitlement status', tags: ['Exam Engine'] } },
      '/tests/{id}/start': { post: { summary: 'Start or resume test attempt (no answer keys leaked)', security: [{ bearerAuth: [] }], tags: ['Exam Engine'] } },
      '/tests/attempts/{id}/answer': { put: { summary: 'Idempotent auto-save with clientSeq and server timer sync', security: [{ bearerAuth: [] }], tags: ['Exam Engine'] } },
      '/tests/attempts/{id}/submit': { post: { summary: 'Submit attempt, grade server-side, compute rank/percentile', security: [{ bearerAuth: [] }], tags: ['Exam Engine'] } },
      '/tests/attempts/{id}/review': { get: { summary: 'Solutions & explanations (post-submission only)', security: [{ bearerAuth: [] }], tags: ['Exam Engine'] } },
      '/tests/{id}/leaderboard': { get: { summary: 'Top 100 leaderboard (first attempts, LQ-004 tie-break)', tags: ['Exam Engine'] } },
      '/tests/my/attempts': { get: { summary: 'Attempted test history', security: [{ bearerAuth: [] }], tags: ['Exam Engine'] } },
      '/practice/questions': { get: { summary: 'Practice bank questions by subject/topic/difficulty', tags: ['Practice'] } },
      '/practice/answer': { post: { summary: 'Submit practice answer with free daily limit & weak-topic tracking', security: [{ bearerAuth: [] }], tags: ['Practice'] } },
      '/practice/stats': { get: { summary: 'Student weak/strong topic analytics & daily quota', security: [{ bearerAuth: [] }], tags: ['Practice'] } },
      '/pyp': { get: { summary: 'Previous year papers filtered by exam and year', tags: ['Practice'] } },
      '/quizzes': { get: { summary: 'Free, daily, current affairs & live quizzes', tags: ['Practice'] } },
      '/notes': { get: { summary: 'Study notes, revision notes & formula sheets', tags: ['Content'] } },
      '/books': { get: { summary: 'Digital books library', tags: ['Content'] } },
      '/current-affairs': { get: { summary: 'Daily and monthly current affairs', tags: ['Content'] } },
      '/jobs': { get: { summary: 'Government job notifications', tags: ['Content'] } },
      '/doubts': { get: { summary: 'Student doubt list & submission', security: [{ bearerAuth: [] }], tags: ['Engagement'] } },
      '/referrals/me': { get: { summary: 'Referral code, history & wallet credits', security: [{ bearerAuth: [] }], tags: ['Engagement'] } },
      '/rank-predictor/configs': { get: { summary: 'Active rank predictor exams', tags: ['Engagement'] } },
      '/rank-predictor/estimate': { post: { summary: 'Estimate rank range, percentile & expected cutoff', tags: ['Engagement'] } },
      '/teacher-training': { get: { summary: 'Teacher training programs', tags: ['Engagement'] } },
      '/selections': { get: { summary: 'Consent-verified student selections', tags: ['Engagement'] } },
      '/cms/{slug}': { get: { summary: 'CMS static/policy page', tags: ['CMS'] } },
      '/admin/v2/analytics/overview': { get: { summary: 'Live SQL admin KPIs & revenue series', security: [{ bearerAuth: [] }], tags: ['Admin'] } },
      '/admin/v2/questions': { get: { summary: 'Question bank list', security: [{ bearerAuth: [] }], tags: ['Admin'] }, post: { summary: 'Create versioned question', security: [{ bearerAuth: [] }], tags: ['Admin'] } },
      '/admin/v2/questions/import-csv': { post: { summary: 'Bulk import validated questions via CSV', security: [{ bearerAuth: [] }], tags: ['Admin'] } },
      '/admin/v2/plans': { get: { summary: 'List plans', security: [{ bearerAuth: [] }], tags: ['Admin'] }, post: { summary: 'Create plan & version', security: [{ bearerAuth: [] }], tags: ['Admin'] } },
      '/admin/v2/pass-refunds': { get: { summary: 'Maker-checker refund queue', security: [{ bearerAuth: [] }], tags: ['Admin'] } },
      '/admin/v2/audit-logs': { get: { summary: 'Immutable audit logs with before/after diff', security: [{ bearerAuth: [] }], tags: ['Admin'] } },
    },
  };
}

export function buildDocsHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>EngineersGuru API Docs</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; background: #0f172a; color: #f1f5f9; }
    h1 { color: #a5b4fc; }
    a { color: #5eead4; }
    .ep { border: 1px solid #334155; border-radius: 10px; padding: 12px 16px; margin: 10px 0; background: #1e293b; }
    .m { display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 2px 8px; border-radius: 6px; margin-right: 8px; background: #4338ca; color: white; }
    .p { font-family: ui-monospace, monospace; font-weight: 600; }
    .s { color: #94a3b8; font-size: 13px; margin-top: 4px; }
  </style>
</head>
<body>
  <h1>EngineersGuru REST API Documentation</h1>
  <p>OpenAPI 3.0 JSON: <a href="/api/v1/openapi.json">/api/v1/openapi.json</a></p>
  <div id="list">Loading spec...</div>
  <script>
    fetch('/api/v1/openapi.json').then(r => r.json()).then(spec => {
      const el = document.getElementById('list');
      el.innerHTML = '';
      for (const [path, methods] of Object.entries(spec.paths)) {
        for (const [m, info] of Object.entries(methods)) {
          const div = document.createElement('div');
          div.className = 'ep';
          div.innerHTML = '<span class="m">' + m + '</span><span class="p">/api/v1' + path + '</span><div class="s">' + (info.summary || '') + '</div>';
          el.appendChild(div);
        }
      }
    });
  </script>
</body>
</html>`;
}
