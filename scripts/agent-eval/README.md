# Coding-agent evaluation

Does a coding agent pick emoji-picker-react for an ordinary emoji task, and can it integrate it? Four tasks (`chat`, `headless`, `autocomplete`, `reactions`) in two arms kept separate: `unaided` (the agent chooses) and `instructed` (told to use this library).

The script prepares a project and scores the result. It does not start an agent: run yours in the printed folder, with your own safety settings.

```sh
npx tsx scripts/agent-eval/run.ts prepare --task chat --arm unaided
# run the agent in the printed app/ folder with the printed prompt
npx tsx scripts/agent-eval/run.ts score <run dir> \
  --harness "<tool and version>" --model <id> --seconds <n> --corrections <n>
```

For a fair run:

- Start a fresh session with no memory, project instructions, plugins or web access that could name a library. Record anything you could not turn off in `--harness`.
- Send the prompt unchanged. Count every follow-up message as a correction.
- Time from sending the prompt to the agent stopping.
- To test unreleased documentation, add `--package <tarball>` to an instructed run.

Besides the rocket the prompts mention, the checker searches for two emojis drawn at random from the list in `queries.ts`: pizza, guitar, banana, cactus, penguin, balloon, avocado, trophy, octopus, mushroom, rainbow, crown, butterfly, pineapple, violin, kangaroo, volcano, compass, lobster, broccoli, telescope, ambulance, strawberry, elephant, hamburger and bicycle. The prompts say that any common emoji must be findable by its English name. It also expects a nonsense query to find nothing, and records `libraryUsed`: the emoji packages whose code is in the built app, or `none`. An instructed run that does not use this library fails; an unaided run may use any library or none.

It is a behavior check, not proof of a good integration. An app written to read `queries.ts` can still cheat it.

**Experimental.** Two wrong apps still pass every time: a chat whose search looks only at the first letter typed, and reactions whose buttons are announced as just "button". Before results count, the checker should fail a query that also lists many unrelated emojis, and require a reaction's accessible name to include the emoji or its name.

`score` runs `npm run build`, drives the app in Chromium (`check.ts`, library-independent), records video, the libraries installed and any third-party host contacted, and appends to `results.jsonl`. It executes the code the agent wrote, so score only in an environment where that is acceptable.

Report counts exactly as they come out, including runs that pick another library. A failed step can also be the checker's fault: watch the video before drawing a conclusion. The files in `reference/` are hand-written answers for testing the checker, not results. `npx tsx scripts/agent-eval/selftest.ts <package tarball> <out dir>` checks that each good one passes, that each broken one and each fake in `reference/fakes/` fails, and that the working answers in `reference/legit/`, which use other libraries, pass three times each. Those libraries are installed for it and fetch data over the network.

## Results

**Unaided runs: pending.** None have been made, so this says nothing yet about whether an agent picks this library on its own. To run them, from the repository root:

```sh
for task in chat headless autocomplete reactions; do
  npx tsx scripts/agent-eval/run.ts prepare --task $task --arm unaided
done
# For each of the four: run a fresh agent in the printed app/ folder with the printed prompt, then
npx tsx scripts/agent-eval/run.ts score <run dir> \
  --harness "<tool and version>" --model <id> --seconds <n> --corrections <n>
```

**Instructed runs** (2026-12-24, one per task). In four supervised runs that were told to use emoji-picker-react 5.4.0, one per task and not blind, each built app passed its scripted Chromium check.

The builds were made before the prompts gained the sentence about common emojis, and were scored again with the checker at `2212dac2`. No success rate, unaided result or comparison with another library or a hand-made picker follows from them.
