# Job descriptions and Mandates belong to the type, not the Node

A Job description was a field on each Role and a Mandate a field on each Body. But Roles of one Role type (eleven Fagkontakter, say) do the same job, so one description was written on a card and the rest had none or a copy that drifted. We moved both onto the type: the Scenario holds `roleTypeJobDescriptions` and `bodyTypeMandates`, maps from a type's name to `{ text, url }`, and every Role or Body of the type shows it. On a Node card a button opens it as a page in a modal.

## Considered Options

- **A Job description on the Node, with the type's as a default** (an override per Role): one-off differences are possible, but there are two places to look and two to keep right, and it brings back the drift.
- **`roleTypes` entries as objects, `{ name, jobDescription }`**: the document sits with its type, but every reader of the type lists (all four kinds share one table) would change from strings to objects.
- **A page of its own for editing a type's document**: a Role type is picked in the Role's panel, so the panel is where you write it, with a note saying how many Roles share it.

## Consequences

- A Role without a Role type has no Job description: give it a type first. Body types are required, so every Body can have a Mandate.
- A Role or Body that still has its own `jobDescription` or `mandate` is invalid, with a message saying it belongs to the type, so nothing is silently ignored.
- Types can be added but not renamed or removed, so a map entry cannot lose its type; validation still rejects one for a type not in the list.
- Programme and Unit types have no document.
