# Programme types are an editable per-Scenario list

Supersedes the first consequence of ADR 0002, which made Programme types (BA, MA, VU, Other) a fixed list in code on the grounds that the levels are a closed set.

In practice they aren't: people modelling the organisation need kinds of Programme beyond those four, and "Other" hides the difference. Programme types are now a per-Scenario list editable in the page, like Body types, starting with BA, MA, VU and Other. Like a Body type, a Programme type is required.

## Consequences

- A Scenario's nodes file holds `programmeTypes` beside `bodyTypes` and `roleTypes`; a Scenario without one gets the four defaults.
- Validation checks a Programme's type against the Scenario's list, not a list in code.
