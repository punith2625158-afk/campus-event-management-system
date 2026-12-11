# Between Bells

**Accessible campus wayfinding, designed around the next class.** A responsive, offline UI/UX prototype. Its campus, route geometry and walk times are fictional.

![Desktop preview showing the planner and route comparisons](desktop.webp)

[Mobile preview](mobile.webp)

## Try it

[Download the HTML](index.html), then open it directly in a browser. No account, internet connection, framework or install is required.

1. Keep **Central Library → Engineering Labs**, with **10 minutes**.
2. Compare a six-minute route with stairs to the nine-minute step-free alternative.
3. Enable **Mostly covered only**. The remaining route takes 12 minutes and is clearly marked two minutes over budget rather than misrepresented as on time.
4. Try **Central Library → Student Union** with that cover filter. See why the result is empty without quietly dropping the constraint.

## Design case study

**Design hypothesis.** A student rushing between buildings needs to know whether they can make the next class without giving up a mobility or weather constraint. This problem statement is a design assumption, not a finding from interviews.

**Flow.** Choose places → set time budget and route needs → compare alternatives → read directions. The map is supplementary; directions and route constraints remain in text. The main action is specific rather than generic (“Find routes”).

**Decisions.** Step-free and mostly covered are requirements, not ranking hints. Time is a budget, not a hard filter: being able to see a late arrival is more actionable than finding no result just because all routes are late. Route choices show duration and barriers before selection; the selected choice has a persistent indicator. Empty results preserve selections and suggest a next step. The design uses clear focus, labeled controls, a live results summary, and a single-column small-screen layout.

**Testing.** Run `node verify-logic.cjs` for the dependency-free logic check. For browser checks, install Python Playwright and its Chromium browser, then run `python verify.py`. This is implementation QA, not a usability study or formal accessibility certification. The next design test is to give five students the same 10-minute scenario and observe whether they find the step-free route and correctly identify when the covered route would be late. Ask at least one participant with first-hand mobility-access needs to review the filters and wording.

**Not included.** Real campus paths, timed walks, validated accessibility data, live weather, user research or analytics. Do not use it for navigation.
