# Language Quest landing policy

Automatically squash-merge every factory coding task targeting main once verified.
This applies regardless of task type or size. No routine operator approval is needed.

Require the factory review and task-specific tests to pass, all blocking findings
to be resolved, and the GitHub check "Language Quest verification" to succeed on
the current proposal. Wait for pending checks. Return failures for repair.
Never bypass repository protections or accept missing checks.

Before merging, check the combined tree with this exact command:
`node --experimental-strip-types tests/layout.mjs`
If the base or head changes, refresh the proposal and verify it again.
After landing, require "Language Quest verification" on main.
