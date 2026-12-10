# The tables depend on fixed NMH Role and Body types

The Tables view (the Programme ledger, Studieleder load, dependency matrix and Role sheet) reads the Scenario in terms of who is in charge of which Programmes: Roles of type Studieleder, Fagkontakt and Programkontakt, and Bodies of type Programutvalg. Those four names are NMH's own, and the tables' figures (a Studieleder's FTE share plus its contacts', students per Studieleder, Undervisere) only make sense for them.

We name them as constants in one module, `app/model/tables/constants.js`, instead of reading them from settings. Role and Body types are otherwise editable per Scenario (ADR 0003 made the same move for Programme types), so a Scenario that renames or drops one of these types gets tables without those Roles, and the Tables view says so.

## Considered Options

- **Configurable types** (a setting naming which Role type leads Programmes, which are its contacts, which Body type is the Programutvalg): works for another organisation, but there is none, and the settings, their editor and their migration would be built for a guess.
- **Derive the roles from the Relationships** (any Role with a Responsible for is a "Studieleder"): needs no names, but cannot tell a Studieleder from a Fagkontakt, and the tables treat them differently (the Studieleder carries the Programmes, the contacts sit under it).

## Consequences

- The constants (`STUDIELEDER`, `FAGKONTAKT`, `PROGRAMKONTAKT`, `PROGRAMUTVALG`) are the one place the names live; other code takes them from there.
- Making them configurable waits for a second organisation; this ADR is then superseded.
