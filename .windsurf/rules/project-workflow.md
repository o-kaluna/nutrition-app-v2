---
trigger: always_on
description: Project workflow rules for nutrition-app-v2
---

# nutrition-app-v2 workflow rules

This project is nutrition-app-v2.

Stack:
- Expo SDK 54
- React Native
- TypeScript
- Expo Router
- Expo Go live preview on iPhone

After every completed coding task, do a Git checkpoint.

Required workflow:
1. Run validation:
   npx tsc --noEmit

2. Check:
   git status

3. If validation passes:
   git add .
   git commit -m "short task summary"
   git push

4. If validation fails:
   do not commit
   fix errors first
   rerun validation
   only then commit and push

Never commit:
- node_modules
- .env
- .expo
- dist
- build
- ios/
- android/
- local cache files

Final response must include:

DONE:
-

CHANGED FILES:
-

VALIDATION:
-

GIT:
- commit hash:
- pushed: yes/no

MANUAL QA:
-

KNOWN LIMITATIONS:
-

OPENCLAW MEMORY UPDATE:
-
