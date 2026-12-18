# Areas are not Nodes

We want to mark non-binding groupings on the canvas, such as the Fagkontakter, the Møteplasser om studier or where FoU work happens, with a label and a description. A Programme group already draws a frame around Nodes, but it is a Node: it can be Responsible for things and be a Hop's end. We decided that an Area is not a Node. It is a list of member Nodes with a label, description and colour, kept in its own Scenario file (`areas.json`), drawn as an outline hugging its members, and it carries no meaning in the model.

## Considered Options

- **A new Node kind, like Programme group**: Relationships and Hops would come for free, but so would the suggestion that the grouping is part of the structure, which is what "ikke forpliktende" rules out.
- **A field on each Node listing its Areas**: no new file, but an Area's label and description would have nowhere to live.
- **Freehand regions on the canvas**: they could cover empty space, but they go stale whenever the layout moves.

## Consequences

- Nothing can point at an Area. If a grouping needs arrows, it should be a Body or another Node.
- Areas never move Nodes; members far apart give an Area a stepped shape that reaches round the Nodes between them, so it still reads as one region.
- Removing a Node removes it from every Area; an Area with no members is removed.
