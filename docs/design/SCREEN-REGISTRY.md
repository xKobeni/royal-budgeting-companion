# Screen registry and navigation

Five primary tabs: Home, Activity, Budget, Savings, More. Quick add is a prominent action, not an additional primary destination. Expo Router routes should be thin. Home and Activity are production financial screens from 04E; Budget and Savings are implemented in 04F. More links to working analytics, category management, settings, privacy information and About in 04G. Education, calendar, recurrence, reports and backup remain clearly marked as planned.

| Area                  | Planned screens / interactions                                                                                                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Launch                | Branded splash, welcome, optional 3-slide intro, role, optional name/preferred period/opening funds                                                                                             |
| Home                  | Personalized greeting, derived available balance/hide toggle, savings summary, daily/weekly/monthly overview, empty budget/goal states, recent saved activity, contextual tip and quick actions |
| Activity              | Persistent history grouped by local date, all/income/expense filters, search, details, edit and confirmed delete                                                                                |
| Transaction           | Income/expense or goal-linked savings transfer with editable PHP decimal input, category/date, expandable optional note, atomic save, validation and success/error feedback                       |
| Budget                | Daily/weekly/monthly selector, overall/category limits, progress, add/edit/remove, warnings                                                                                                     |
| Savings               | Overview, active/completed goals, goal create/detail, contributions/withdrawals, archive                                                                                                        |
| More                  | Personalized profile, analytics and category tools, settings/privacy/About, clearly labeled future modules                                                                                      |
| Analytics             | Historical daily/weekly/monthly periods, real SQLite totals, comparison, SVG spending trend, category/source breakdown, savings transfers, budget utilization and evidence-based insights       |
| Categories            | Income/expense categories; create, rename, icon/color, archive and restore; historical links retained                                                                                           |
| Learning              | Lesson list, lesson detail, quiz, progress and tips                                                                                                                                             |
| Calendar & recurrence | Month view, selected day, upcoming entries, recurring rules, confirm record occurrence                                                                                                          |
| Notifications         | Budget warnings and reminders, read state, settings                                                                                                                                             |
| Reports               | Period filter, derived totals, CSV and PDF/print export                                                                                                                                         |
| Settings              | Profile, preferred budget period, appearance, persistent reduced-motion/haptics and balance-visibility preferences                                                                              |
| Privacy / About       | Local data disclosure, no-account/no-school-record-sharing explanation, original school crest, app version and purpose                                                                          |
| Planned               | Financial education, calendar, recurring transactions, reports, backup/restore and biometric security                                                                                           |
| System states         | Loading, empty, invalid input, failure, confirmation, permission denied, undo                                                                                                                   |

Typical expense flow: open quick add -> enter an amount using the native decimal keyboard -> select category if needed -> save; default date today, optional note. Avoid a multi-page form. Preserve decimal precision and show a clear save result. Back closes sheet before navigating when appropriate; prevent lost unsaved data without excessive dialogs. Onboarding skip and optional inputs are important. Avoid showing a full settings list on the dashboard.

Prototype source includes functions for these screens, including period controls, reports, quiz, recurring entries, backup, and a prototype lock-info screen. This is evidence of prototype scope, not native security or production completion.
