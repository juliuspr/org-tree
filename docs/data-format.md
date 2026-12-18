# Data format

How Org Tree stores Scenarios on disk. Written for people and for Claude editing the files by hand. Terms follow `GLOSSARY.md`. The model module (`app/model/`) enforces these rules: the server rejects invalid data, and the page shows a readable error if the files are invalid.

All files are UTF-8 JSON. Field names are English; Node names and Body and Role type values are the organisation's own words, usually Norwegian.

## Layout

```
data/
├── scenarios.json                 the Scenario index
└── scenarios/
    └── <scenario-id>/
        ├── nodes.json             Body types, Role types and Nodes
        ├── relationships.json     Relationships
        ├── signals.json           Signals and their Pathways
        └── areas.json             Areas (optional)
```

The server reads `data/` by default. Start it with `--data <folder>` (or `ORG_TREE_DATA=<folder>`) to use another folder.

A Scenario's folder name is its id. A missing file counts as empty.

## Ids

Every Node, Relationship, Signal and Pathway has an `id`: a string unique within its Scenario. Use short, readable, stable ids such as `n-rektor` or `r-line-rektor`. Don't reuse an id for something else. A duplicated Scenario keeps its Node ids so Scenarios can be compared.

## The Scenario index: `scenarios.json`

Lists the Scenarios in the order the picker shows them.

| Field         | Required | Meaning                                   |
| ------------- | -------- | ----------------------------------------- |
| `id`          | yes      | The Scenario's folder name under `scenarios/`. |
| `name`        | yes      | Shown in the picker, e.g. "Nåsituasjon".  |
| `description` | no       | One or two sentences shown in the picker. |

"Last changed" is not stored; it is the latest modification time of the Scenario's files.

```json
{
  "scenarios": [
    { "id": "nasituasjon", "name": "Nåsituasjon", "description": "As it is today." },
    { "id": "forslag-a", "name": "Forslag A", "description": "Merge the two utvalg." }
  ]
}
```

## Nodes: `nodes.json`

```json
{
  "bodyTypes": ["Styre", "Ledergruppe", "Utvalg", "Komité", "Fagråd"],
  "roleTypes": ["Rektor", "Viserektor", "Studieleder", "Fagseksjonsleder", "Fagkontakt"],
  "programmeTypes": ["BA", "MA", "VU", "Other"],
  "unitTypes": ["Seksjon", "Fagseksjon"],
  "bodyTypeMandates": {
    "Styre": { "text": "Highest authority of the college.", "url": "https://example.org/mandat.pdf" }
  },
  "roleTypeJobDescriptions": {
    "Rådgiver": { "text": "Advises students on exams." }
  },
  "nodes": [
    { "id": "n-styret", "kind": "body", "name": "Styret", "bodyType": "Styre" },
    { "id": "n-rektor", "kind": "role", "name": "Rektor", "roleType": "Rektor", "fte": 1, "headcount": 1 },
    { "id": "n-radgiver", "kind": "role", "name": "Rådgiver", "roleType": "Rådgiver", "fte": 4, "headcount": 5 },
    { "id": "n-studieavdelingen", "kind": "unit", "name": "Studieavdelingen",
      "position": { "x": 420, "y": 300 } },
    { "id": "n-studenter", "kind": "stakeholder", "name": "Studenter" },
    { "id": "n-ba-utoving", "kind": "programme", "name": "Bachelor i utøving", "programmeType": "BA" },
    { "id": "n-ba-kirkemusikk", "kind": "programme", "name": "Kirkemusikk", "programmeType": "BA",
      "group": "n-kirkemusikk" },
    { "id": "n-ma-kirkemusikk", "kind": "programme", "name": "Kirkemusikk", "programmeType": "MA",
      "group": "n-kirkemusikk" },
    { "id": "n-kirkemusikk", "kind": "programme_group", "name": "Kirkemusikk" },
    { "id": "n-bukl", "kind": "programme", "name": "BUKL", "programmeType": "BA" },
    { "id": "n-slagverk", "kind": "variant", "name": "Slagverk", "programme": "n-bukl" },
    { "id": "n-utho11", "kind": "course", "name": "Hovedinstrument I", "code": "UTHO11" },
    { "id": "n-forum", "kind": "course_part", "name": "Forum og interpretasjon" }
  ]
}
```

`bodyTypeMandates` and `roleTypeJobDescriptions` hold the Mandate of a Body type and the Job description of a Role type: an object from a type in the list to `{ "text": "...", "url": "..." }`, either or both, each a string. `text` is the purpose or responsibilities written out; `url` links to the official document. Every Body or Role of the type shares it; a Role or Body does not have one of its own, and a Role with no type has no Job description. Both are optional, and a missing one reads as empty.

`bodyTypes` is the Scenario's list of Body types, `roleTypes` its list of Role types and `programmeTypes` its list of Programme types and `unitTypes` its list of Unit types. Add a value to the list before using it on a Body, Role, Programme or Unit; values can be added, not renamed or removed. A new Scenario starts with the lists above. A nodes file without `programmeTypes` reads as if it had the four values above, and one without `unitTypes` as if it had `Seksjon` and `Fagseksjon`.

Every Node has:

| Field         | Required | Meaning |
| ------------- | -------- | ------- |
| `id`          | yes      | Unique id. |
| `kind`        | yes      | One of `role`, `unit`, `body`, `stakeholder`, `programme`, `programme_group`, `variant`, `course`, `course_part`. |
| `name`        | yes      | Shown on the canvas. Not blank. |
| `description` | no       | Free text. |
| `position`    | no       | Pinned position `{ "x": number, "y": number }` on the canvas. Leave it out to place the Node automatically. |

### Pinned positions

By default every Node is placed by the automatic tree layout. A Node with a `position` is **pinned**: it is drawn with its centre at that point instead, and its Lines follow it. Nodes below it in the tree keep their automatic places. Dragging a Node on the canvas pins it and writes its `position` to `nodes.json` (rounded to whole units); the pin marker on a pinned Node unpins it, which removes `position`. A Node added from the toolbar is pinned at the centre of the view, and Option-dragging (Alt-dragging) a Node pins a copy of it where it is dropped: same fields, a new `id`, no Relationships. With several Nodes selected, the selection bar can align their top or left edges with the highest or leftmost (two or more), or space them evenly across or down (three or more): the outermost two stay and the gaps between edges become equal. Each pins every Node it moves; a Programme group's frame counts as one box and brings its Programmes along.

Coordinates are canvas units, the same units the layout uses: `x` grows to the right, `y` grows downwards, and the first root of the tree sits at about `{ "x": 0, "y": 0 }`, with each tree level about 124 units below the one above. To pin by hand, add `position`; to unpin, delete it.

```json
{ "id": "n-studieavdelingen", "kind": "unit", "name": "Studieavdelingen", "position": { "x": 420, "y": 300 } }
```

A **Role** (`"kind": "role"`) may also have:

| Field            | Meaning |
| ---------------- | ------- |
| `roleType`       | One of the Scenario's `roleTypes`, e.g. `Studieleder`. Shown as a tag on the Node. Leave it out for a Role with no type. |
| `fte`            | Position share (FTE): a number of 0 or more, the total across all holders (e.g. `4` for four full-time Rådgivere, `0.5` for one half-time Prorektor). The page shows and takes it in per cent (`0.5` is 50 %). |
| `headcount`      | Number of people: a whole number of 0 or more, how many people hold the Role. |
| `teachers`       | Undervisere: a whole number of 0 or more. Has a meaning only for a Role of type `Studieleder`, `Fagkontakt` or `Programkontakt`; the page shows it only on those. |

A **Body** (`"kind": "body"`) has:

| Field      | Required | Meaning |
| ---------- | -------- | ------- |
| `bodyType` | yes      | One of the Scenario's `bodyTypes`. Shown as a tag on the Node. |

A **Programme** (`"kind": "programme"`) has:

| Field           | Required | Meaning |
| --------------- | -------- | ------- |
| `programmeType` | yes      | One of the Scenario's `programmeTypes`, e.g. `BA`. Shown as a tag on the Node. |
| `students`      | no       | Students: a whole number of 0 or more, how many students the Programme has. |
| `group`         | no       | The id of the Programme group the Programme is in. A Programme is in at most one Programme group. A copy of a Programme (Option-drag) is not in its Programme group. |

A Programme is outside the tree: it has no Line, and no Node has a Line to it. Unpinned Programmes are drawn in their own band below the tree. Who is in charge of a Programme is shown with Responsible for.

A **Programme group** (`"kind": "programme_group"`) is a named set of Programmes run together, e.g. "Kirkemusikk" (its BA, MA and VU). It has only the common fields: no type of its own and no Line. Its Programmes are the Programmes whose `group` is its id; the Programme group itself holds no list of them. On the canvas it is a labelled frame drawn behind its Programmes, sized to fit them; in the Programme band, a Programme group's unpinned Programmes sit side by side. An arrow to or from the frame leaves it at its edge; one between the frame and one of its own Programmes crosses the frame's title strip, from the frame's top edge to the Programme's top. Dragging the frame moves (and pins) all its Programmes by the same distance, and pins the group itself at the frame's centre; a Programme can still be dragged on its own. A Programme group with no Programmes is valid, keeps its Relationships and is drawn as a small empty frame at its own `position`, or in the Programme band if it has none. When the last Programme leaves a Programme group (removed, or taken out of it), the page pins the Programme group at the centre of the frame it had, so the empty frame stays where it was. Deleting a Programme group takes its Relationships with it and leaves its Programmes ungrouped where they are (the page pins any unpinned ones where they were drawn); the page can first copy each Responsible for to the Programme group onto every Programme in it, skipping any the Programme already has.

In the page, selecting two or more Programmes (Shift-click or a Shift-drag box) shows "Group Programmes", which asks for a name and makes the Programme group; a Programme already in another Programme group moves to the new one. A Programme group's panel lists its Programmes and adds one with "Add Programme…" (click it on the canvas); a Programme's panel shows its Programme group and "Remove from Programme group".

A **Unit** (`"kind": "unit"`) has:

| Field      | Required | Meaning |
| ---------- | -------- | ------- |
| `unitType` | no       | One of the Scenario's `unitTypes`, e.g. `Fagseksjon`. Shown as a tag on the Node. Leave it out for a Unit with no type. |

A **Variant** (`"kind": "variant"`) is one set of Courses within a Programme for some of its students, e.g. Slagverk in BUKL. Variants are optional: most Programmes have none. A Variant has:

| Field       | Required | Meaning |
| ----------- | -------- | ------- |
| `programme` | yes      | The id of the Programme the Variant belongs to, in the same Scenario. A Variant belongs to exactly one Programme. Only a Variant has a `programme`. |
| `initials`  | no       | One or two characters shown on the Variant's circle, e.g. `SL`. Without them the circle shows the first two letters of the name. Only a Variant has `initials`. |

Like a Programme's `group`, `programme` is a field, not a Relationship: it is not drawn as an arrow. The Programme's name is shown as a tag on the Variant and after its name in lists, "Slagverk (BUKL)", so same-named Variants of different Programmes read apart. Deleting a Programme deletes its Variants too, with every Relationship from or to them; the page warns first and names them. A copy of a Variant (Option-drag) keeps its Programme.

On the canvas a Variant is not a box: it is a small circle with its initials in the lower part of its Programme's box, below a dashed separator; hover over it for its name. A Programme with Variants is taller than other Programmes to hold them, seven circles to a row, in file order, and its top lines up with the other Programmes in the band. Pinned, its `position` is the centre of its top part (where a Programme without Variants would be centred), and the box grows downwards from there. A Variant always sits in its Programme, so a `position` on a Variant is ignored; dragging a Variant's circle drags its Programme, and clicking it selects the Variant.

In the page, "+ Variant" asks which Programme the new Variant belongs to, offering the selected Programme (or the selected Variant's) first; with no Programme in the Scenario, add one first. A Variant's panel shows its Programme, which can be changed there, and its initials, and lists the Courses Placed in it ("Has Course…"); a Programme's panel lists its Variants.

A **Course** (`"kind": "course"`) is a course with its own code in the catalogue. Courses with the same name (e.g. "Hovedinstrument I" in two Variants) are separate Courses, told apart by their codes. It has:

| Field  | Required | Meaning |
| ------ | -------- | ------- |
| `code` | no       | The Course code, free text, e.g. `UTHO11`. Shown as a tag on the Node and after the name in lists: "Hovedinstrument I (UTHO11)". Only a Course has a `code`. |

A **Course part** (`"kind": "course_part"`) is a named part of a Course's teaching, e.g. "Orkester" or "Forum og interpretasjon". It has only the common fields. One Course part is one Node however many Courses share it: each Course that contains it gets its own Part of (see Relationships), so the arrows fan out from it to every Course.

Variants, Courses and Course parts are outside the tree: they have no Line, and no Node has a Line to them. Variants sit in their Programme (above). Unpinned Courses sit in a row below the Programme band, and Course parts in a row below that, each in file order. Pinned ones stay where they are pinned, and can be dragged like any Node.

A **Stakeholder** has only the common fields.

Leave optional fields out rather than writing them empty: the page removes a field when it is cleared, and drops a Job description or Mandate whose text and link are both empty.

Never put named people in the data: a Role is a position, not a person.

## Relationships: `relationships.json`

```json
{
  "relationships": [
    { "id": "r-line-rektor", "type": "line", "from": "n-rektor", "to": "n-styret" },
    { "id": "r-mem-rektor-lg", "type": "membership", "from": "n-rektor", "to": "n-ledergruppe",
      "function": "leader" },
    { "id": "r-appoints-kn", "type": "appoints", "from": "n-styret", "to": "n-klagenemnda" },
    { "id": "r-advises-fr", "type": "advises", "from": "n-fagradet", "to": "n-utdanningsutvalget",
      "note": "Once per semester" },
    { "id": "r-sh-studenter", "type": "stakeholder_of", "from": "n-studenter", "to": "n-studieavdelingen",
      "note": "Via the student union" },
    { "id": "r-resp-studieleder-ba", "type": "responsible_for", "from": "n-studieleder", "to": "n-ba-utoving" },
    { "id": "r-part-forum-utho11", "type": "part_of", "from": "n-forum", "to": "n-utho11" },
    { "id": "r-placed-utho11-slagverk", "type": "placed_in", "from": "n-utho11", "to": "n-slagverk" },
    { "id": "r-placed-utho11-bukl", "type": "placed_in", "from": "n-utho11", "to": "n-bukl" }
  ]
}
```

| Field  | Required | Meaning |
| ------ | -------- | ------- |
| `id`   | yes      | Unique id. |
| `type` | yes      | One of the fixed types below. |
| `from` | yes      | Id of the Node the Relationship starts at. |
| `to`   | yes      | Id of the Node it points at. |
| `note` | no       | Free text explaining nuances. |

Types:

| `type`           | Meaning | Direction |
| ---------------- | ------- | --------- |
| `line`           | Line: places a Node in the tree. | From a Node **to the Node above it**. |
| `membership`     | Membership: a Role in a Body, or as leader of a Unit. May have `function`: `leader`, `secretary`, `observer` or `member`. | From the Role to the Body or Unit. |
| `appoints`       | Appoints: one Node appoints the members of another. | From the appointer to the appointed. |
| `advises`        | Advises: one Node gives advice to another. | From the adviser to the advised. |
| `stakeholder_of` | Stakeholder of: connects a Stakeholder to a Node it relates to. | From the Stakeholder to the Node. |
| `responsible_for` | Responsible for: a Role or Body is in charge of a Programme, of each Programme in a Programme group, or of a Variant, Course or Course part. | From the Role or Body to the Programme, Programme group, Variant, Course or Course part. |
| `part_of`        | Part of: a Course part belongs to a Course that contains it. | From the Course part to the Course. |
| `placed_in`      | Placed in: a Course is taken by the students of a Variant or a Programme. | From the Course to the Variant or Programme. |

More about each:

- **Line** places a Node in the tree under another Node. A Node has at most one Line, Lines never form a cycle, and a Stakeholder never has one. A Node without a Line is a separate root. Stakeholders are drawn in their own band above the tree, not in it.
- **Membership** always goes from a **Role** to a **Body** or a **Unit** (a Role leading a Unit is a Membership with `"function": "leader"`). `function` is optional and is one of `leader`, `secretary`, `observer`, `member`; no other Relationship type has a `function`. A Leadership group is a Body of type `Ledergruppe` whose member Roles are linked to it by Membership.
- **Responsible for** always goes from a **Role** or a **Body** to a **Programme**, a **Programme group**, a **Variant**, a **Course** or a **Course part**, e.g. a Studieleder or a Programutvalg to each Programme it covers, or to the Programme group that holds them; Responsible for a Programme group means Responsible for each Programme in it. A Programme may have several (a Studieleder and a Programutvalg), and one Role or Body may be Responsible for several Programmes. A Role is in charge of a Variant, a Course or a Course part too (an Emneansvarlig or Delemneansvarlig Role; those are Role type values, data). Responsible for a Course does not reach the Course's parts, so a Hop between two Roles that meet only through a shared Course part is Off-structure (ADR 0004, `course-parts-are-shared-not-owned`).
- **Part of** always goes from a **Course part** to a **Course**. A Course part shared by many Courses has one Part of to each, and at most one to the same Course. In the page, a Course part's panel lists the Courses it is Part of ("Part of…") and a Course's panel its Course parts ("Has Course part…"); add one with "Part of… (a Course)" or "Add Course part…".
- **Placed in** always goes from a **Course** to a **Variant** or a **Programme**. A Course shared by several Variants or Programmes has one Placed in to each, and at most one to the same Variant or Programme. A Course every Variant of a Programme takes may be Placed in the Programme itself, even when the Programme has Variants. In the page, a Course's panel lists the Variants and Programmes it is Placed in ("Placed in…") and a Variant's or Programme's panel the Courses Placed in it ("Has Course…"); add one with "Placed in… (a Variant or Programme)" or "Add Course…". It is drawn with its own line style and can be hidden with the Relationship toggles.
- **Appoints**, **Advises** and **Stakeholder of** connect any two Nodes in the direction shown above.
- `note` is optional text on any Relationship, e.g. `"Via the student union"`. Leave it out rather than writing it empty.

A **Leadership group** needs nothing beyond this: give a Body `"bodyType": "Ledergruppe"` and link its member Roles to it with Membership, the leader with `"function": "leader"`. On the canvas a Leadership group shows its member count, and each member Role shows a marker (a star for the leader); pointing at or selecting any Body or Unit with members highlights it and its members and draws their Memberships, even when Membership is toggled off.

Relationships other than Line are drawn as overlays on the tree, each type in its own colour and dash pattern, and each can be hidden with the "Relationships shown" toggles. The order of Relationships in the file does not matter.

In the page, a Node's side panel shows its Line and its other Relationships. "Set Line…"/"Change Line…" and "Pick on canvas…" ask you to click the other Node on the canvas; a Line that would make a cycle, or a Line for a Stakeholder, is refused with a message and not saved. A new Line replaces the Node's old one (it gets a new id).

## Signals: `signals.json`

Signals and their Pathways. A Scenario without Signals has `{ "signals": [] }`.

```json
{
  "signals": [
    {
      "id": "s-klage-undervisning",
      "name": "Student complaint about teaching",
      "description": "A student is unhappy with how a course is taught.",
      "frequency": "~200/year",
      "pathways": [
        {
          "id": "p-klage-som-i-dag",
          "name": "as it is",
          "outcome": "lost",
          "hops": [
            { "from": "n-studenter", "to": "n-radgiver", "channel": "email",
              "note": "Sent to a Rådgiver the student happens to know" },
            { "from": "n-radgiver", "to": "n-studieleder", "channel": "verbal" },
            { "from": "n-studieleder", "to": "n-dekan", "channel": "email" }
          ]
        },
        {
          "id": "p-klage-tiltenkt",
          "name": "as intended",
          "outcome": "decided",
          "hops": [
            { "from": "n-studenter", "to": "n-studieavdelingen", "channel": "form" },
            { "from": "n-studieavdelingen", "to": "n-studieleder", "channel": "archive case" },
            { "from": "n-studieleder", "to": "n-utdanningsutvalget", "channel": "meeting" }
          ]
        }
      ]
    }
  ]
}
```

A **Signal**:

| Field         | Required | Meaning |
| ------------- | -------- | ------- |
| `id`          | yes      | Unique id (shared with Nodes, Relationships and Pathways). |
| `name`        | yes      | What kind of information it is. Not blank. |
| `description` | no       | Free text. |
| `frequency`   | no       | Free text, e.g. `"~200/year"`. |
| `pathways`    | no       | A list of Pathways; missing means none. |

A **Pathway**:

| Field     | Required | Meaning |
| --------- | -------- | ------- |
| `id`      | yes      | Unique id. |
| `name`    | yes      | E.g. `"as it is"` or `"as intended"`. Not blank. |
| `outcome` | yes      | Where the Signal ends up: `decided`, `archived`, `lost` or `unknown`. |
| `hops`    | no       | The Hops in order; missing means none yet. |

A **Hop** is one step from one Node to another:

| Field     | Required | Meaning |
| --------- | -------- | ------- |
| `from`    | yes      | Id of the Node the information comes from. |
| `to`      | yes      | Id of the Node it goes to. |
| `channel` | yes      | How it moves, free text: e.g. `email`, `meeting`, `archive case`, `verbal`. `""` means not set yet (a Hop recorded in the page starts that way). |
| `note`    | no       | Free text. |

More about Pathways:

- **Hops connect.** Each Hop starts at the Node where the previous Hop ended: `hops[i].from` equals `hops[i-1].to`.
- **Entry point and End point are not stored.** The Entry point is the first Hop's `from`, the End point the last Hop's `to`. Don't add fields for them.
- **Any two Nodes may be connected by a Hop.** A Hop between two Nodes that no Relationship connects (of any type, in either direction) is an **Off-structure Hop**: information bypassing the structure. A Responsible for to a Programme group also connects its Role or Body to each Programme in the Programme group, so a Hop between them is not Off-structure. Part of and Placed in connect like any Relationship: a Hop between a Course part and a Course it is Part of is not Off-structure, and neither is one between a Course and a Variant or Programme it is Placed in. Being in a Programme group is part of the structure too: a Hop between a Programme group and one of its own Programmes, either way, is not Off-structure; nor is one between a Variant and its own Programme. A Hop between a Variant and another Programme is Off-structure unless a Relationship connects them. Off-structure Hops are allowed; they are drawn in red and dashed so they stand out.
- **Hops are the least settled part of the format.** Keep to the fields above; the shape may be refined once real Signals are entered.

In the page, the "Signals" button opens a panel listing the Signals. Choose a Signal to edit it and its Pathways; the chosen Pathway is drawn on the canvas with numbered Hops, its Entry point marked and its outcome shown at its End point. "Record Pathway" adds Hops by clicking Nodes in order: on a Pathway without Hops the first click is the Entry point, and each later click adds a Hop from the End point to the clicked Node. Each Hop's channel and note are edited in the list. Hops stay connected when they are changed:

- **Removing** the first or last Hop shortens the Pathway at that end; removing a Hop in the middle joins its neighbours (the next Hop then starts where the removed one started).
- **Moving a Hop up** visits its Node one place earlier (moving it down, one place later); the Hop's channel and note move with it.
- **Deleting a Node** that a Pathway uses asks first, then takes the Node out of every Pathway the same way: the Hop arriving at it goes and the Hop leaving it starts from the Node before. When editing by hand, keep every Pathway connected and every Hop pointing at existing Nodes.

## Areas: `areas.json`

An **Area** is a labelled, tinted outline around a chosen set of Nodes, e.g. "Fagkontakter" or "Møteplasser om studier": a non-binding grouping, purely visual. It is not a Node: nothing points at it, and it has no effect on the layout, the Tables view, the Baseline comparison, Hops or Off-structure Hops (see `docs/adr/0007-areas-are-not-nodes.md`). The file is optional: a Scenario without it has no Areas.

```json
{
  "areas": [
    {
      "id": "a-fagkontakter",
      "label": "Fagkontakter",
      "description": "Ikke forpliktende: who teachers can ask about their subject.",
      "members": ["n-fagkontakt-blas", "n-fagkontakt-strykere"],
      "colour": "green"
    }
  ]
}
```

| Field         | Required | Meaning |
| ------------- | -------- | ------- |
| `id`          | yes      | Unique id (shared with Nodes, Relationships, Signals and Pathways), e.g. `a-fagkontakter`. |
| `label`       | yes      | Shown on the Area's label tab. Not blank. |
| `description` | no       | Free text, shown as the label tab's tooltip. |
| `members`     | yes      | The ids of its Nodes, at least one. Any kind of Node except a Variant; a Node may be in several Areas. The order has no meaning. |
| `colour`      | no       | One of `blue`, `green`, `amber`, `rose`, `violet`, `teal`. Without it, an Area takes the colours in that order by its place in the list (the seventh starts again at `blue`). |

On the canvas an Area is drawn above the bands and behind the Programme group frames, Lines, arrows and Nodes. Its outline hugs its members: each member's box (a Programme with Variants at its full height, a Programme group as its frame) is padded by 22 units, a little more than half the gap between neighbours in a row, so there is room around the members and the padding never reaches a Node that is not a member. Edges a little out of line are evened out, so the outline is straight. The shape is the smallest stepped shape around the padded boxes with no dents (every row and every column crosses it once): low at the sides and tall where members stack up, and one piece, with a step joining members that share no row or column. A Node that is not a member and reaches the shape's edge is bitten out, padded like a member but never into a member's padding; one lying wholly inside stays covered, so the shape has no holes. Where the bites split the shape, a strip 14 units wide joins the pieces, crossing the fewest other Nodes. The shape is drawn like a band, with a dashed edge and rounded corners, but in a fainter tint. The label tab, the Area's label in small capitals like a band's, sits above the shape's top left.

The "Areas" toggle beside the "Relationships shown" toggles shows or hides every Area. It is on at first, and the choice is kept for the rest of the visit, like the Relationship toggles. While a Node is selected (or pointed at) or a Pathway is shown, Areas are dimmed like the Nodes that are not involved, except an Area containing that Node, which stays at full tint.

An Area made in the page ("Make Area" with two or more Nodes selected) is written with its `colour`: the one it would take by its place in the list, so it keeps that colour when an Area before it is deleted. Clicking an Area's label tab selects its members and opens the Area; dragging the tab moves all its members by the same distance and pins each, in one edit, like dragging a Programme group's frame: a Programme group that is a member brings its Programmes along, and a Node that is both a member and in a member Programme group moves once. Removing an Area's last member in the page deletes the Area.

Deleting a Node takes it out of every Area; an Area left without members is deleted too, and the question asked before deleting names it. A copy of a Node (Option-drag) is in no Area.

## Rules

The data is invalid, and is rejected or reported, if any of these fail:

1. Ids are unique within a Scenario (across Nodes, Relationships, Signals, Pathways and Areas).
2. Every Node `kind` is one of `role`, `unit`, `body`, `stakeholder`, `programme`, `programme_group`, `variant`, `course`, `course_part`.
3. Every Relationship `type` is one of the fixed types above.
4. Every `from` and `to`, in Relationships and Hops, is the id of a Node in the same Scenario.
5. A Node has at most one Line.
6. Lines never form a cycle (A's Line to B, B's Line to A).
7. A Stakeholder has no Line, and a Programme, Programme group, Variant, Course or Course part has none and is no Node's Line target: they are outside the tree (`OUTSIDE_TREE_KINDS` in `app/model/constants.js`, the one list that validation, layout and the editors read).
8. A Body's `bodyType` is in the Scenario's `bodyTypes`, and a Role's `roleType`, if present, is in its `roleTypes`.
9. Every Node has a `name` that is not blank.
10. A Role's `fte` is a number of 0 or more; its `headcount` and `teachers`, and a Programme's `students`, are whole numbers of 0 or more.
11. Each entry of `roleTypeJobDescriptions` and `bodyTypeMandates` is an object whose `text` and `url`, if present, are strings, under a type in the Scenario's `roleTypes` or `bodyTypes`. A Role has no `jobDescription` and a Body no `mandate` of its own.
12. Each file has the shape shown above: an object whose lists (`bodyTypes`, `roleTypes`, `programmeTypes`, `unitTypes`, `nodes`, `relationships`, `signals`, `areas`) are lists, and `bodyTypeMandates` and `roleTypeJobDescriptions` are objects. A missing list counts as empty, except `programmeTypes` and `unitTypes`, which get their default lists when missing.
13. A Membership goes from a Role to a Body or a Unit.
14. Only a Membership has a `function`, and it is one of `leader`, `secretary`, `observer`, `member`.
15. A Relationship's `note`, if present, is text.
16. A Signal and a Pathway have a `name` that is not blank; a Signal's `description` and `frequency`, if present, are text; `pathways` and `hops` are lists.
17. A Pathway's `outcome` is one of `decided`, `archived`, `lost`, `unknown`.
18. A Hop's `channel` is text (may be `""`), and its `note`, if present, is text.
19. In each Pathway, consecutive Hops connect: each Hop starts where the previous one ended.
20. A Node's `position`, if present, is `{ "x": number, "y": number }` with finite numbers.
21. A Programme's `programmeType` is in the Scenario's `programmeTypes`.
22. A Responsible for goes from a Role or a Body to a Programme, a Programme group, a Variant, a Course or a Course part.
23. Only a Programme has a `group`, and it is the id of a Programme group in the same Scenario.
24. A Unit's `unitType`, if present, is in the Scenario's `unitTypes`.
25. A Part of goes from a Course part to a Course, and there is at most one Part of from the same Course part to the same Course.
26. Only a Course has a `code`, and it is text.
27. A Placed in goes from a Course to a Variant or a Programme, and there is at most one Placed in from the same Course to the same Variant or Programme.
28. A Variant has a `programme`, and it is the id of a Programme in the same Scenario. Only a Variant has a `programme`.
29. Only a Variant has `initials`, and they are text of at most two characters.
30. Every Area `members` entry is the id of a Node in the same Scenario, and not of a Variant.
31. A Node is listed at most once in the same Area's `members`.
32. An Area has at least one member.
33. An Area has a `label` that is not blank; its `description`, if present, is text.
34. An Area's `colour`, if present, is one of `blue`, `green`, `amber`, `rose`, `violet`, `teal` (`AREA_COLOURS` in `app/model/constants.js`).

A Node without a Line is drawn as a separate root of the tree; that is allowed.

## Viewing without the server (read-only)

The page also works on a generic static file server, with no Org Tree server running: it finds no API, reads `scenarios.json` and the Scenario files directly, and becomes read-only (a "Read-only" badge shows and editing is hidden). Serve the whole repo and open `/app/`, e.g. `python3 -m http.server` in the repo root, then `http://localhost:8000/app/`. The page looks for the data folder at `../data/` relative to the page; a page served elsewhere can point to it with `<meta name="org-tree-data" content="<url of the data folder>/">`. "Last changed" comes from the host's `Last-Modified` headers, if any.

## Creating, duplicating and deleting Scenarios

The picker manages Scenarios through the server; doing the same by hand means editing `scenarios.json` and the Scenario folders to match.

- **New Scenario.** Its id is a readable slug of its name (`Forslag A` → `forslag-a`, with `æ ø å` written `ae o a`), with `-2`, `-3`… added if the id is taken. Its folder gets all four files, empty except for the default Body types `Styre`, `Ledergruppe`, `Utvalg`, `Komité`, `Fagråd`. It is added at the end of the index.
- **Duplicate.** The new Scenario's files are a copy of the original's with every id kept, so the two can be compared Node by Node. It gets its own id from its name and is added at the end of the index; the two are independent from then on.
- **Rename.** Only `name` and `description` in the index change. The id, and so the folder name, stays.
- **Delete.** The entry is removed from the index and the Scenario's folder is deleted.

## Saving: how the server writes a Scenario file

The page saves every edit at once by sending the whole changed file to the server (`PUT /api/scenarios/<id>/files/<nodes|relationships|signals|areas>` with `{ "version": "<token>", "content": { ... } }`). The server:

1. **Checks the version token.** Reading a Scenario gives each file a `version`: a hash of the file's bytes, so any edit on disk, including Claude's, changes it. A write must name the version it was based on (`null` for a file that does not exist yet). If the file changed since, the write is refused as a conflict (HTTP 409) with the file as it is now, and the page reloads and says so. Nothing is overwritten.
2. **Validates the whole Scenario** as it would be after the write, with the rules above. If any rule fails, the write is refused (HTTP 422) with the readable messages, which the page shows, and nothing is written.
3. **Writes the file** in one step (written to a temporary file, then renamed) as JSON indented by two spaces, and answers with the new version.

Deleting a Node changes up to four files: the page first writes `relationships.json` without the Node's Relationships, `signals.json` with the Node taken out of its Pathways and `areas.json` with the Node taken out of its Areas (an Area left without members is removed), then `nodes.json` without the Node, so the data on disk is valid after each write. When editing by hand, make the same change in all of them.

## Live updates and editing by hand

The server watches the data folder. When a file changes, whoever changed it (Claude, an editor, `git checkout`), it announces the change on an event stream (`GET /api/events`, server-sent events): `event: change` with `{ "scenario": "<id>", "file": "<nodes|relationships|signals|areas>", "version": "<token>" }` (`version` is `null` if the file was deleted), or `{ "index": true }` when `scenarios.json` changed. A new connection first gets `event: ready`. An open page reloads the Scenario when a file's version differs from the one it holds, keeping its view position and selected Node, so edits made by hand appear within a moment.

If a hand edit leaves the data broken, the page still shows the Scenario as far as it can and lists the problems in readable form:

- **A rule is broken** (e.g. a Relationship points at a Node that does not exist): the Scenario is drawn and the broken rules are listed. A change made in the page is only saved if the Scenario has no errors afterwards, so fix the errors by hand or with one edit in the page that removes them all.
- **A file is not valid JSON or does not have the expected shape**: reading the Scenario gives that file `content: null`, its `version`, and an `error` with a readable `message`; the page draws the Scenario without it, says which file is broken, and saves nothing until the file is fixed (saving would replace the broken file). Once the file is fixed on disk the page updates by itself.
