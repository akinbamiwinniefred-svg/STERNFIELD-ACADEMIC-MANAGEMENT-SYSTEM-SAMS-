# SAMS folder structure

The homepage is the root `index.html`. Each school section has independent role folders:

- `preschool/admin`, `preschool/teacher`, `preschool/student`
- `lower-primary/admin`, `lower-primary/teacher`, `lower-primary/student`
- `upper-primary/admin`, `upper-primary/teacher`, `upper-primary/student`
- `college/admin`, `college/teacher`, `college/class-teacher`, `college/subject-teacher`, `college/student`

In College, `teacher` is the common role-selection/account entry point. Class Teacher and Subject Teacher each have their own login, signup, dashboard, pages and sidebar. The Subject Teacher sidebar contains only its subject-register and school-information features; it does not expose class attendance, results or parent-contact tools.

Shared CSS, JavaScript, icons, images and backend remain at the project root so every section uses one consistent system.
