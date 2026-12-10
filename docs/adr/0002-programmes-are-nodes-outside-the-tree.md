# Study programmes are a Node kind of their own, outside the tree

We need to show which study programmes each Studieleder and each Programutvalg is in charge of. We made Programme a fifth Node kind, linked by a new Relationship type, Responsible for (from a Role or a Body to a Programme). Like Stakeholders, Programmes have no Line and sit in their own band (below the tree) unless pinned.

## Considered Options

- **A Body (type "Studieprogram")**: no new kind, but a Body is a group that meets and decides; a programme does neither. Memberships "in a programme" would mean nothing, and Programmes would mix with real Bodies in every list.
- **A text field or list on the Role/Body**: lightest, but the link is many-to-many (one Programutvalg covers several programmes, a programme has a Studieleder and a Programutvalg), it can't be drawn, and a programme couldn't be a Signal's Entry or End point.
- **Reusing Membership**: Membership means "a Role sits in a Body"; overloading it would blur Leadership groups and member counts.

## Consequences

- Programme types (BA, MA, VU, Other) are a fixed list in code, not a per-Scenario list like Body and Role types: the levels are a closed set, and "Other" covers the rest.
- A Line from or to a Programme is invalid. The band and the "Responsible for" toggle keep the canvas readable with many Programmes.
