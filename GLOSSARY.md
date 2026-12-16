# Org Tree

A tool for communicating how an organisation is structured and how information (Signals) travels through it.

Naming rule: all terms are English. Norwegian words are listed under _Avoid_ because they have proven confusing. Body type and Role type values (Komité, Utvalg, Fagråd, Ledergruppe, Styre…; Rektor, Studieleder, Emneansvarlig, Delemneansvarlig…) are the organisation's own names and stay Norwegian as data.

## Structure

**Scenario**:
One complete, self-contained model of the organisation, e.g. "Nåsituasjon" or "Forslag A". A new Scenario is made by duplicating an existing one; Nodes keep their ids.
_Avoid_: Version, snapshot, draft

**Node**:
Anything placed on the canvas: a Role, a Unit, a Body, a Stakeholder, a Programme, a Programme group, a Variant, a Course or a Course part.
_Avoid_: Box, item, entity

**Role**:
A position in the organisation, e.g. "Rektor" or "Rådgiver". Never a named person.
_Avoid_: Rolle, stilling, person, employee

**Unit**:
An organisational unit people work in, e.g. an avdeling, seksjon or fakultet.
_Avoid_: Enhet, department

**Unit type**:
The kind of a Unit, e.g. Seksjon or Fagseksjon. Optional; the list of Unit types is editable per Scenario.
_Avoid_: Enhetstype

**Body**:
A group that meets and decides or advises, e.g. a komité, utvalg, fagråd, ledergruppe or styre.
_Avoid_: Organ, entity, committee (as the general term)

**Body type**:
The kind of a Body, e.g. Komité or Ledergruppe. The list of Body types is editable per Scenario.
_Avoid_: Organtype

**Role type**:
The kind of a Role, e.g. Rektor, Studieleder or Fagkontakt. Optional; the list of Role types is editable per Scenario. It says what position a Role is, not which Bodies it leads: that is a Membership with function leader.
_Avoid_: Stillingstype

**Leadership group**:
A Body of type Ledergruppe whose members are Roles.
_Avoid_: Ledergruppe (as a term; it is a Body type value)

**Stakeholder**:
A party outside the organisation that interacts with it, e.g. students or a ministry. Often where a Signal enters.
_Avoid_: Interessent, external, actor

**Programme**:
A study programme the organisation offers, e.g. "BA Utøvende klassisk". Not a group that meets and not a position: it is what Roles and Bodies are Responsible for. Outside the tree, like a Stakeholder.
_Avoid_: Studieprogram, program

**Programme type**:
The level of a Programme, e.g. BA, MA, VU (videreutdanning) or Other. Every Programme has one; the list of Programme types is editable per Scenario, like Body types.
_Avoid_: Programtype, degree

**Programme group**:
A named set of Programmes run together, e.g. "Kirkemusikk" (its BA, MA and VU). Being Responsible for a Programme group means being Responsible for each Programme in it. Changing a Programme group's Studieleder or Programutvalg in the Programme ledger also replaces any Responsible for of that kind on its Programmes, so the whole group follows.
_Avoid_: Bundle, programme cluster, group (alone)

**Variant**:
One set of Courses within a Programme for some of its students, e.g. Slagverk in BUKL, or a part-time route. Optional: most Programmes have none, and a Variant belongs to exactly one Programme.
_Avoid_: Study plan, studieplan, studieretning, study direction

**Course**:
A course with its own code in the catalogue, e.g. "UTHO11 Hovedinstrument I". Courses with the same name in different Variants are different Courses.
_Avoid_: Emne, module, subject

**Course part**:
A named part of a Course's teaching with its own content and organisation, e.g. "Orkester" or "Forum og interpretasjon". One Course part can belong to many Courses across Programmes.
_Avoid_: Delemne, subcourse, component, section

**Area**:
A labelled, non-binding outline around a chosen set of Nodes, e.g. "Fagkontakter" or "Møteplasser om studier", with an optional description. Purely visual: not a Node, no Relationships, and no effect on the layout, the tables or Hops. A Node can be in several Areas; a Variant can't be in any.
_Avoid_: Band, zone, group (alone)

**Band**:
A row the layout makes for one Node kind outside the tree: Stakeholders above it; Programmes, Courses and Course parts below. Unpinned Nodes of that kind sit in it; a pinned Node leaves it.
_Avoid_: Area, row (alone)

## Relationships

**Relationship**:
A typed, directed link between two Nodes. The set of types is fixed.
_Avoid_: Relasjon, edge, connection

**Line**:
The primary Relationship that places a Node in the tree, pointing to the Node above it. Each Node has at most one.
_Avoid_: Linje, parent, reports-to

**Membership**:
A Relationship placing a Role in a Body or as leader of a Unit, optionally with a function such as leader, secretary or observer.
_Avoid_: Medlemskap

**Appoints**:
A Relationship where one Node appoints the members of another, e.g. a styre appoints a komité.
_Avoid_: Oppnevner

**Advises**:
A Relationship where one Node gives advice to another, e.g. a fagråd advises an utvalg.
_Avoid_: Rådgir

**Stakeholder of**:
A Relationship connecting a Stakeholder to a Node it relates to.

**Placed in**:
A Relationship from a Course to a Variant or a Programme whose students take it. A Course every Variant of a Programme takes can be Placed in the Programme itself.
_Avoid_: Emneplassering, belongs to

**Part of**:
A Relationship from a Course part to a Course that contains it. A Course part shared by many Courses has one Part of each.
_Avoid_: Child of, parent, contains

**Responsible for**:
A Relationship from a Role or a Body to a Programme, Programme group, Variant, Course or Course part it is in charge of, e.g. a Studieleder to its Programmes or a Delemneansvarlig to a Course part.
_Avoid_: Ansvarlig for, owns, manages

## Metadata

**Position share (FTE)**:
The share of a full-time position a Role represents, as a full-time equivalent; with several holders, the total.
_Avoid_: FTE share, Stillingsprosent

**Number of people**:
How many people hold a Role.
_Avoid_: Headcount, Antall

**Students**:
How many students a Programme has.
_Avoid_: Studenter, enrolment

**Undervisere**:
The number of Undervisere (`teachers` in the data) a Studieleder, Fagkontakt or Programkontakt Role covers.
_Avoid_: Teachers, lærere

**Contact**:
A Fagkontakt or Programkontakt Role. A Fagkontakt Advises the Studieleder Roles of the Programmes it serves and is never Responsible for a Programme; it is shared by several Studieledere, so its FTE share is shown beside theirs, not added to it. A Programkontakt works under a Studieleder for the Programmes it is Responsible for. The tables show "Other contacts" on a Role sheet or Body sheet. In the code a Node a Role or Body deals with is a counterpart, and the Roles the tables count figures for (Studieleder and the Contacts) are resource Roles; the UI says "everyone it deals with" and does not show these two terms.

**Job description**:
The written responsibilities of a Role type, shared by every Role of that type: optional text and/or a link to the official document. A Role has none of its own, and a Role without a Role type has none.
_Avoid_: Instruks

**Mandate**:
The written purpose and authority of a Body type, shared by every Body of that type: the Body equivalent of a Job description.
_Avoid_: Mandat, terms of reference

## Signals

**Signal**:
A named kind of information that enters the organisation and travels through it, e.g. "Student complaint about teaching". May note a frequency, e.g. "~200/year".
_Avoid_: Message, case, flow

**Pathway**:
An ordered sequence of Hops a Signal follows from its Entry point to its End point. A Signal can have several, e.g. "as it is" vs "as intended".
_Avoid_: Bane, route, flow, path

**Entry point**:
The Node where a Pathway begins: where the Signal enters the organisation.
_Avoid_: Inngang, source

**End point**:
The Node where a Pathway ends: where the Signal is decided, archived or lost.
_Avoid_: Sluttpunkt, destination

**Hop**:
One step of a Pathway from one Node to another, with a channel (e.g. email, meeting) and an optional note.
_Avoid_: Hopp, step, edge

**Off-structure Hop**:
A Hop between two Nodes that no Relationship connects: information bypassing the structure. Being in a Programme group counts as a connection: a Hop between a Programme group and one of its own Programmes is not Off-structure, and neither is one between a Role or Body and a Programme in a Programme group it is Responsible for.
_Avoid_: Shortcut, bypass

## Views

**Tables view**:
The page of a Scenario that shows its figures in tables beside the canvas: Programme ledger, Studieleder load and Sheets (Role sheets and Body sheets). It shares the canvas's session, so edits made in either are saved at once and undone together.
_Avoid_: Spreadsheet, report

**Programme ledger**:
The table with one row per Programme, grouped by Studieleder, with students, the Studieleder's FTE share, its Programkontakter per Programme, the Fagkontakter that advise the Studieleder and the share per student. A Fagkontakt's FTE share is shown, not added to the Studieleder's. A Programme group is a row of its own above its Programmes.
_Avoid_: Programme list

**Studieleder load**:
The table with one row per Studieleder: its FTE share, students, share per student, Undervisere, share per Underviser, how many Nodes it deals with in each category (Fagkontakt, Komiteleder, Komité, Programutvalg and Ledergruppe first), its communication overhead (the Nodes it deals with, plus its Undervisere when it deals with no Fagkontakt), its share per unit of overhead, and its Studieplaner (the Variants of each Programme, or 1 for a Programme without any). A Studieleder deals with every Node connected, in either direction, to it or to its Programmes (through a Programme group too). Sortable by any column.
_Avoid_: Workload table

**Baseline**:
The other Scenario the Tables view is compared with ("Compare with", kept in the address). It is read only and kept current on live updates. Beside a Role's FTE share, sum, students and communication overhead the view shows Δ, the change from the baseline, matched by Node id; a Node missing from the baseline is marked "new".
_Avoid_: Reference Scenario

**Sheet**:
The page of the Tables view's Sheets tab for one Node: a Role sheet or a Body sheet. Its address names the Node (`sheet=<id>`), so a link from one Sheet to another is an ordinary link.
_Avoid_: Card, profile

**Role sheet**:
The Sheet of one Studieleder, Fagkontakt or Programkontakt Role: its figures, its Programmes and everyone it deals with, grouped by category, the Relationship that connects each on an i. A Fagkontakt's Programmes are those of the Studieledere it advises, shown read only. Removing a Programme there removes only that Role's Responsible for.
_Avoid_: Role card

**Body sheet**:
The Sheet of one Body: its members with their function, the students of the Programmes it is Responsible for, its Programmes and everyone else it deals with. It has no FTE figures: a member's FTE share belongs to its own Programmes. Members are edited on the canvas, not there.
_Avoid_: Body card
