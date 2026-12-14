# Database
Schema: `backend/src/database/migrations/001_init.sql` (26 tables incl. audit_logs, refresh_tokens).

```mermaid
erDiagram
  users ||--o| student_profiles : has
  users ||--o| teacher_profiles : has
  categories ||--o{ courses : groups
  courses ||--o{ subjects : has
  subjects ||--o{ chapters : has
  chapters ||--o{ topics : has
  topics ||--o{ lectures : has
  courses ||--o{ batches : runs
  batches ||--o{ batch_students : has
  users ||--o{ batch_students : joins
  batches ||--o{ live_classes : schedules
  live_classes ||--o{ attendance : tracks
  users ||--o{ orders : places
  courses ||--o{ orders : for
  orders ||--o{ payments : settled_by
  users ||--o{ course_enrollments : has
  courses ||--o{ course_enrollments : grants
  courses ||--o{ test_series : has
  test_series ||--o{ tests : has
  tests ||--o{ questions : has
  questions ||--o{ question_options : has
  tests ||--o{ test_attempts : attempted
  test_attempts ||--o{ student_answers : records
  users ||--o{ video_progress : saves
  users ||--o{ notifications : receives
```
Money is stored in integer paise. Teacher scoping: teacher sees only rows joined via `batches.teacher_id` / `live_classes.teacher_id`.
