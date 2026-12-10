# Feature registry

The approved HTML demonstrates intended workflows but is not evidence of native completion. Phase 04E delivers a persistent foundation and working Home/Activity subset; later modules remain gated.

| ID  | Module        | Requirements                                                                                 | Target                                                                                   |
| --- | ------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| M01 | Onboarding    | Welcome, skip intro, role, optional name/opening funds, preferred period                     | 04D; opening-funds import 04E                                                            |
| M02 | Profile       | Student/teacher/staff; editable local preferences                                            | Onboarding and local profile mirror 04D; profile editing 04G                             |
| M03 | Dashboard     | Available balance, total funds, set aside, period summary, quick add, recent activity, tips  | 04E                                                                                      |
| M04 | Transactions  | Amount-first keypad, income/expense, date/category/note, search/filter, details, edit/delete | Basic persistent flow 04E; undo and extensions 05A                                       |
| M05 | Categories    | Role-based presets, custom categories, edit/archive/restore, keep historical links           | Stable role-based defaults 04E; management 04G                                           |
| M06 | Budget        | Daily/weekly/monthly overall and category limits, remaining/overage, warnings, history       | 04F                                                                                      |
| M07 | Savings       | Multiple goals, targets/dates, contribution/withdrawal, completion/archive                   | 04F                                                                                      |
| M08 | Analytics     | Income/expense summaries, category/source breakdown, trends, savings and budget insights     | Local analytics 04G; education/extended reports later                                    |
| M09 | Education     | Six offline lessons, contextual tips, examples, quizzes and progress                         | 05C                                                                                      |
| M10 | Notifications | In-app warnings; optional local reminders and privacy-safe content                           | 05D                                                                                      |
| M11 | Recurring     | Rule scheduling, explicit record/confirm, prevent duplicate occurrence                       | 05D                                                                                      |
| M12 | Calendar      | Scheduled financial activities and upcoming bills                                            | 05D                                                                                      |
| M13 | Reports       | Period totals, CSV and printable PDF export via user action                                  | 05D                                                                                      |
| M14 | Privacy       | Local data information, balance hiding, optional app lock, encrypted database evaluation     | Privacy information and persistent display hiding 04G; app lock/encryption evaluation 06 |
| M15 | Settings      | Appearance, reduced motion, profile, categories, notification preferences                    | Profile, appearance, budget period, haptics and motion settings 04G                      |
| M16 | Backup        | Versioned, validated local export/restore, reset confirmation                                | 06                                                                                       |

## Phase 05A original proposal traceability

| Original requirement | RBC implementation | Status |
| --- | --- | --- |
| Track money | Local SQLite ledger with income, expense and opening-balance records; available and period totals | Covered |
| Manage expenses | Quick Add expense tracker, editable categories, budgets, Activity filters and expense analytics | Covered |
| Set savings goals | Multiple savings goals, targets/dates, contributions, withdrawals and history | Covered |
| Build financial awareness | Financial Insights, needs/wants/other breakdown, trends, comparisons and contextual tips | Covered |
| Income Tracker | Allowance/salary/other income entry and income-source analytics | Covered |
| Expense Tracker | Food, transport, school and personal expense entry with notes, dates and editing | Covered |
| Budget Categories | Needs/wants/other classifications plus role-based and custom income/expense categories | Covered |
| Savings Goals | Realistic target/date goals, progress and archive-safe balances | Covered |
| Budget Summary | Income, expense, savings, available balance and budget utilization views | Covered |

Deferred future backlog: expanded education hub, quizzes and lessons; recurring transactions; calendar/reminders; advanced exports/reports. None are required by the original proposal sample or core feature list.

Categories: income examples allowance/salary, scholarship, bonus, gifts, side income; expense examples food, transportation, school needs, bills, mobile load, health, household and personal needs. Allow users to personalize. Learning topics: budgeting basics, needs vs wants, savings, emergency funds, expense planning and smart spending. No AI or bank integrations required. Cloud accounts/sync and anonymous feedback remain future candidates, not v1 requirements.
