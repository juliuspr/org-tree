# A Fagkontakt advises Studieledere; its FTE share is shown, not summed

A Fagkontakt is a subject contact (Messing, Sang, Klaver) shared by the Programmes of several Studieledere. The tables used to count a Fagkontakt only where it was Responsible for a Programme, and added its FTE share to that section's total. Most Fagkontakter in nmh-v1 instead Advise Studieledere, so they were missing from the Programme ledger, and the one that was Responsible had its shared FTE share booked to a single section. We decided that a Fagkontakt Advises the Studieleder Roles it serves and is never Responsible for a Programme. The Programme ledger, Role sheet and Studieleder load list the Fagkontakter that advise each Studieleder with their FTE share, but do not add it to the Studieleder's total. The Scenario's totals show the Fagkontakter's FTE share once, on its own.

## Considered Options

- **Responsible for the Programmes**: what the glossary said, but "Responsible" overstates a shared contact, and every Fagkontakt would need new links.
- **Advises the Programmes directly**: precise, but repeats what the link to the Studieleder already says.
- **Split a Fagkontakt's FTE share between the Studieledere it advises** (evenly or by students): keeps one total per section, but the split is an allocation nobody made.

## Consequences

- A Fagkontakt that is Responsible for something is flagged with a warning, not an error, so data being edited still saves.
- A section's total is the Studieleder's own FTE share; the contacts' sum no longer exists per section.
- Programkontakt is not yet decided: it may keep the old meaning (Responsible for Programmes, summed) or follow this one.
- Amends ADR 0004, whose tables put "the contacts under" the Studieleder through Responsible for.
