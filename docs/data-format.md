# Data format

How Org Tree stores Scenarios on disk. Written for people and for Claude editing the files by hand. Terms follow `GLOSSARY.md`. The model module (`app/model/`) enforces these rules: the server rejects invalid data, and the page shows a readable error if the files are invalid.

All files are UTF-8 JSON. Field names are English; Node names and Body type values are the organisation's own words, usually Norwegian.

## Layout

```
data/
├── scenarios.json                 the Scenario index
└── scenarios/
    └── <scenario-id>/
        ├── nodes.json             Body types and Nodes
        ├── relationships.json     Relationships
        └── signals.json           Signals and their Pathways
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
  "nodes": [
    { "id": "n-styret", "kind": "body", "name": "Styret", "bodyType": "Styre",
      "mandate": { "text": "Highest authority of the college.", "url": "https://example.org/mandat.pdf" } },
    { "id": "n-rektor", "kind": "role", "name": "Rektor", "fte": 1, "headcount": 1 },
    { "id": "n-radgiver", "kind": "role", "name": "Rådgiver", "fte": 4, "headcount": 5,
      "jobDescription": { "text": "Advises students on exams." } },
    { "id": "n-studieavdelingen", "kind": "unit", "name": "Studieavdelingen",
      "position": { "x": 420, "y": 300 } },
    { "id": "n-studenter", "kind": "stakeholder", "name": "Studenter" }
  ]
}
```

`bodyTypes` is the Scenario's list of Body types. Add a value here before using it on a Body.

Every Node has:

| Field         | Required | Meaning |
| ------------- | -------- | ------- |
| `id`          | yes      | Unique id. |
| `kind`        | yes      | One of `role`, `unit`, `body`, `stakeholder`. |
| `name`        | yes      | Shown on the canvas. |
| `description` | no       | Free text. |
| `position`    | no       | Pinned position `{ "x": number, "y": number }` on the canvas. Leave it out to place the Node automatically. |

A **Role** (`"kind": "role"`) may also have:

| Field            | Meaning |
| ---------------- | ------- |
| `fte`            | FTE share: a number, the total across all holders (e.g. `4` for four full-time Rådgivere). |
| `headcount`      | Headcount: how many people hold the Role. |
| `jobDescription` | Job description: `{ "text": "...", "url": "..." }`, either or both. |

A **Body** (`"kind": "body"`) has:

| Field      | Required | Meaning |
| ---------- | -------- | ------- |
| `bodyType` | yes      | One of the Scenario's `bodyTypes`. Shown as a tag on the Node. |
| `mandate`  | no       | Mandate: `{ "text": "...", "url": "..." }`, either or both. |

A **Unit** and a **Stakeholder** have only the common fields.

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
      "note": "Via the student union" }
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

## Signals: `signals.json`

Signals and their Pathways. Until Signals are built, an empty list is fine:

```json
{ "signals": [] }
```

A Signal has `id`, `name`, optional `description` and `frequency` (free text such as `"~200/year"`), and `pathways`: a list of Pathways, each with `id`, `name`, `outcome` and an ordered list of `hops`, each Hop with `from`, `to` (Node ids), `channel` and optional `note`. This section will be expanded when Signals are implemented.

## Rules

The data is invalid, and is rejected or reported, if any of these fail:

1. Ids are unique within a Scenario (across Nodes, Relationships, Signals and Pathways).
2. Every Node `kind` is one of `role`, `unit`, `body`, `stakeholder`.
3. Every Relationship `type` is one of the fixed types above.
4. Every `from` and `to`, in Relationships and Hops, is the id of a Node in the same Scenario.
5. A Node has at most one Line.
6. Lines never form a cycle (A's Line to B, B's Line to A).
7. A Stakeholder has no Line: Stakeholders are outside the tree.

A Node without a Line is drawn as a separate root of the tree; that is allowed.

## Viewing without the server (read-only)

The page also works on a generic static file server, with no Org Tree server running: it finds no API, reads `scenarios.json` and the Scenario files directly, and becomes read-only (a "Read-only" badge shows and editing is hidden). Serve the whole repo and open `/app/`, e.g. `python3 -m http.server` in the repo root, then `http://localhost:8000/app/`. The page looks for the data folder at `../data/` relative to the page; a page served elsewhere can point to it with `<meta name="org-tree-data" content="<url of the data folder>/">`. "Last changed" comes from the host's `Last-Modified` headers, if any.

## Creating, duplicating and deleting Scenarios

The picker manages Scenarios through the server; doing the same by hand means editing `scenarios.json` and the Scenario folders to match.

- **New Scenario.** Its id is a readable slug of its name (`Forslag A` → `forslag-a`, with `æ ø å` written `ae o a`), with `-2`, `-3`… added if the id is taken. Its folder gets all three files, empty except for the default Body types `Styre`, `Ledergruppe`, `Utvalg`, `Komité`, `Fagråd`. It is added at the end of the index.
- **Duplicate.** The new Scenario's files are a copy of the original's with every id kept, so the two can be compared Node by Node. It gets its own id from its name and is added at the end of the index; the two are independent from then on.
- **Rename.** Only `name` and `description` in the index change. The id, and so the folder name, stays.
- **Delete.** The entry is removed from the index and the Scenario's folder is deleted.
