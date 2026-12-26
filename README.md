# Pretty Strong

"Strong looks good on you." A strength training app for a private group of women and their coaches. Phone first, installable, and works without signal during a workout.

- **App:** https://aheisig2006-art.github.io/Pretty-Strong/
- **Demo with made-up people:** https://aheisig2006-art.github.io/Pretty-Strong/demo/

## Work on it

```
npm install
npm run dev:demo        # made-up people, no accounts
npm run dev:emulators   # real sign-in and rules against a local copy of Firebase (needs Java 25)
npm test                # training logic and permission rules
```

Every push to `main` runs the tests, then publishes the site.

## Where things are

| Folder | What it holds |
| --- | --- |
| `firestore.rules` | Every permission. **Publish changes in the Firebase console** (Firestore, Rules). Pushing to GitHub does not do it. |
| `src/training` | Exercises, program generator, progression, records, check-in advice. No screens. |
| `src/api` | Reading and saving data |
| `src/athlete`, `src/coach`, `src/ui` | Screens |
| `src/ui/look.ts` | The color choices. The app is dark only, on purpose. |
| `src/demo` | The demo's made-up people |
| `docs/training-sources.md` | Where the training numbers come from |

## Privacy rules worth knowing

- Each coach has one reusable code, such as a first name. A code only lets an athlete ask. They are connected once that coach accepts, and either side can end it.
- Someone who taps "I'm a coach" gets nothing until the app owner accepts them and gives them a code. Only the owner can create or change codes.
- Health information and check-ins are hidden from the coach until the athlete shares them, and can be hidden again.
- The app owner manages coaches and cannot read athlete data through the app. Anyone with access to the Firebase console can see the raw database, so keep that access to yourself.
- The owner role is a document at `roles/{user id}` with `owner: true` and `coach: true`. It can only be set in the Firebase console.
