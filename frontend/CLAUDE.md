# Strom Board frontend: instructions for AI edits

Before **every** change in this folder:

1. Read `design.md` in full. Part A is the visual system (tokens, components); Part B (sections 5–9) holds the
   mandatory project inputs: stack, app shell (navbar + sidebar), density rules, plugins, and the edit checklist.
2. Use the `frontend-design` plugin skill for UI work (see design.md §8.1 for installing it). Where it differs from
   design.md, design.md wins.
3. Finish every change by running `npm run build`; it must pass. Then check the design.md §9 checklist.
4. If you add a dependency, plugin or convention, update design.md in the same change.
