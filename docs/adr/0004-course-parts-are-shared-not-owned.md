# Course parts are shared, not owned

We want to show how emner and delemner hang together: one delemne is part of many emner, often across Programmes and Fagseksjoner (in NMH's catalogue, "Hovedinstrument" sits in 26 emner, "Forum og interpretasjon" in 16, "Orkester" in 10), and that sharing is invisible in every general overview. We added three Node kinds outside the tree, Variant, Course and Course part, and linked a Course part to each Course it belongs to with a many-to-many Relationship, Part of. A Course is Placed in a Variant, or in a Programme that has none; Variant is an optional level because only some Programmes (e.g. BUKL: Slagverk, Klaver…) split their students into separate sets of Courses.

## Considered Options

- **A parent_id or Line from Course part to Course**: the obvious first shape, but a shared Course part would need one copy per Course, and the copies hide exactly the sharing we want to show; a Delemneansvarlig would be Responsible for many boxes or for an arbitrary one.
- **A list of Courses as a field on the Course part** (like a Programme's group): many-to-many, but it can't be drawn, and the fan-out is the picture.
- **A fixed depth, Programme → Variant → Course**, with a same-named Variant for Programmes that don't split: uniform, but mostly noise, and it hides that some Programmes really are deeper than others.
- **Variants as nested Programmes**: Programmes don't nest and Programme groups are flat, so this needs nesting built anyway, and "Programme" would mean three levels.

## Consequences

- A Hop between two Roles that meet only through a shared Course part (e.g. the Delemneansvarlig for Orkester and the Emneansvarlig for UTHO11) is Off-structure on purpose: that coordination bypasses the structure, and showing it is the point.
- Delemne groups (Treblåsforum and Messingforum under Forum og interpretasjon) are left out; if they need different holders, a group becomes a Course part of its own.
