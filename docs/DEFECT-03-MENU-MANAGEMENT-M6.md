# M6 – DEFECT-03: Staff Menu Management

## Defect details
- **Defect ID:** DEFECT-03
- **Related test cases:** TC-F05, TC-F06, TC-F07
- **Severity:** Major
- **Priority:** High
- **Testing tag:** M6 – Functional Testing (use the exact label required by the course M6 template)

## Resolution implemented
- Added a Staff Dashboard with a Menu Management section.
- Staff and administrators can add, edit, and delete menu items.
- Menu availability can be set to Available or Unavailable.
- Menu data is stored in `app/data/menu.json` and persists across server restarts.
- Customers and guests receive only available menu items.
- Menu write endpoints require an authenticated staff or administrator session.
- Administrator-only order management and staff-account creation remain restricted to administrators.

## API verification recorded in the implementation source
The implementation package's local API verification recorded these expected outcomes:

| Check | Expected HTTP status | Recorded result |
|---|---:|---:|
| Guest creates menu item | 401 | 401 |
| Customer creates menu item | 403 | 403 |
| Staff creates menu item | 201 | 201 |
| Staff edits menu item | 200 | 200 |
| Staff deletes menu item | 200 | 200 |
| Staff accesses admin order API | 403 | 403 |
| Staff creates another staff account | 403 | 403 |
| Admin creates menu item | 201 | 201 |
| Admin views orders | 200 | 200 |

These are results recorded in the supplied implementation notes; rerun them against the integrated M6 copy before treating them as a fresh regression-test execution.

## Browser evidence
`M6-Evidence/M6-DEFECT-03-STAFF-MENU-MANAGEMENT.png` shows the Staff Dashboard and menu-management controls. Capture additional fresh screenshots for add, edit, delete, and role-restriction results if required by the M6 submission rubric.

## Verification status
- JavaScript syntax and existing unit tests should be rerun against this integrated copy.
- Manual browser regression testing is still required on the integrated M6 copy.
