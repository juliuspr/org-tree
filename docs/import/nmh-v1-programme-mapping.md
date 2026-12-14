# nmh-v1 programme import: mapping to mark up

Sources: **PDF** = "4. Revidert forslag – studieledelse og programutvalgsinndeling 1.12.26"; **docx** = "2026 12 NY Ressurstabeller – forslag" (your proposal, which nmh-v1 follows).
Rule used for the defaults: the PDF decides *which programmes exist* and *Students* (2025–26 heads); the docx decides *who is Responsible for* them where it is clear. Where they disagree, the "PDF says" column shows the alternative.

**How to mark up:** fill the **Decision** column: `ok`, `no` (skip), or write what you want instead. Anything left blank is treated as **ok**, except rows marked ✏️, which need an answer.

Ids in `code` are existing nodes. **NEW** means a Role or Body that doesn't exist yet. The import only links to it once you've created it (or answered to add it).

---

## Global questions

| #   | Question                                                                                                                                                                                                                             | Default                                                           | Decision                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------- |
| Q1  | Naming: new Programmes are named without a level prefix, with the level in Programme type (like "Kirkemusikk" + MA). The utøvende ones in the data use a prefix ("MA Utøvende klassisk"). Which style for new MA utøving programmes? | No prefix, e.g. "Operarepetitør" (MA)                             | no prefix, the current ones with prefix should be ammended |
| Q2  | Should the import also set Students on the **existing** Programmes (table A)?                                                                                                                                                        | Yes                                                               | ok                                                         |
| Q3  | Roles and Bodies that don't exist yet (Studieleder musikkteori, master musikkped., PPU, MP; PUMM; the Programkontakt roles): leave them out of this import and add them in a later step?                                             | Yes, leave them out; their Programmes are added without that link | ok                                                         |
| Q4  | Do any of this in `nasituasjon` too?                                                                                                                                                                                                 | No                                                                | no                                                         |

---

## A. Existing Programmes (kept; the import only fills in the changes shown)

> **Done, 2026-12-11, commit `30985ef`.**
> - Students are set on all Programmes except the two PhDs.
> - VU Dirigering is renamed "Dirigering og ensembleledelse".
> - The prefixes are gone (Q1): "BA/MA Utøvende klassisk" are now "Utøvende klassisk" with type BA or MA.
> - A12/A13 split: the existing nodes became "Utøvende IJ" (BA 32 `n-4zzeo8`, MA 14 `n-a2p32w`). New "Utøvende folkemusikk" nodes sit right beside them in the same group: BA 9 `n-9zz55e`, MA 3 `n-kuov9x`. Each gets the same Studieleder as its IJ sibling (BA `n-63w7ca`, MA `n-a6v60t`).
> - Musikkterapi is now MA, in group G1.
> - The placeholder "Pedagogiske studier" Programme was replaced by group G4.
> - A17/A18: the PDF has no student count for either PhD programme; its "Antall stud." cell is empty on both pages. The only figures are the docx's guesses (KU "14?", musikkforskning "25?"), so Students stays blank. Write a number here if you want one set.

| #   | Node       | Name / type now                 | Change                                        | Students                   | Group now               | Decision                                              |
| --- | ---------- | ------------------------------- | --------------------------------------------- | -------------------------- | ----------------------- | ----------------------------------------------------- |
| A1  | `n-0gsdto` | Kirkemusikk / BA                | –                                             | 10                         | Kirkemusikk             | ok                                                    |
| A2  | `n-v1hngf` | Kirkemusikk / MA                | –                                             | 4                          | Kirkemusikk             | ok                                                    |
| A3  | `n-692yge` | Kirkemusikk / VU                | –                                             | 10                         | Kirkemusikk             | ok                                                    |
| A4  | `n-dwwty8` | Komposisjon / BA                | –                                             | 12                         | Komposisjon             | ok                                                    |
| A5  | `n-h0svph` | Komposisjon / MA                | –                                             | 9                          | Komposisjon             | ok                                                    |
| A6  | `n-ebtsqf` | Komposisjon / VU                | –                                             | 5                          | Komposisjon             | ok                                                    |
| A7  | `n-iyy88d` | Dirigering / BA                 | –                                             | 12 ¹                       | Dirigering              | ok                                                    |
| A8  | `n-ymcos3` | Dirigering / MA                 | –                                             | 5 ¹                        | Dirigering              | ok                                                    |
| A9  | `n-1l7vpo` | Dirigering / VU                 | rename to "Dirigering og ensembleledelse"? ✏️ | 14 ¹                       | Dirigering              | ok                                                    |
| A10 | `n-g74dnt` | BA Utøvende klassisk / BA       | –                                             | 156                        | Utøvende klassisk       | ok                                                    |
| A11 | `n-258pct` | MA Utøvende klassisk / MA       | –                                             | 91                         | Utøvende klassisk       | ok                                                    |
| A12 | `n-4zzeo8` | BA Utøvende IJ/folkemusikk / BA | keep merged (PDF: IJ 32 + folk 9) ✏️          | 41                         | Utøvende IJ/folkemusikk | actually split for now but place close to one another |
| A13 | `n-a2p32w` | MA Utøvende IJ/folkemusikk / MA | keep merged (PDF: IJ 14 + folk 3) ✏️          | 17                         | Utøvende IJ/folkemusikk | actually split for now but place close to one another |
| A14 | `n-epljri` | Musikkterapi / **Other**        | type → **MA**; move into new group G1         | 34                         | – → Musikkterapi        | ok                                                    |
| A15 | `n-snlxdy` | Pedagogiske studier / Other     | placeholder: see **G4** ✏️                    | –                          | –                       | ok                                                    |
| A16 | `n-gqp8if` | Pianostemmer / Other            | –                                             | 6                          | –                       | ok                                                    |
| A17 | `n-8iwo8h` | PhD i KU / Other                | –                                             | blank (docx guesses "14?") | –                       | doesn't pdf say?                                      |
| A18 | `n-snq6ry` | PhD i musikkforskning / Other   | –                                             | blank (docx guesses "25?") | –                       | doesn't pdf say?                                      |

¹ The PDF gives only "12+5+14" for BA, MA, VU; I assumed that order.

---

## B. New Programme groups

> **Done, 2026-12-11, commit `30985ef`.** For G4, I read your "ok" as option a.
> - **G1 Musikkterapi** `n-9j1ei3`: has Musikkterapi MA. The Studieleder and PU links were moved to it from the Programme.
> - **G2 Musikkteori** `n-du0mq0`: empty, with no links, until N5/N6 and its Studieleder exist.
> - **G3 Frie studier** `n-y7nsix`: empty until N25/N26. Studieleder "FRIBA, FRIMA" and PU IJ/folkemusikk/FRI- are now Responsible for it.
> - **G4 Pedagogiske studier** `n-65jf3g`: sits where the placeholder was and took over its two links (Studieleder "Pedagogiske studier", PU pedagogiske programmer). The placeholder `n-snlxdy` was deleted. Nothing else referred to it.

| #     | Group               | Members                                     | Responsible for (on the group)                                                                                                                                                                                                       | Decision |
| ----- | ------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| G1    | Musikkterapi        | A14, N1                                     | Studieleder Musikkterapi `n-hb3vlp` + PU Musikkterapi `n-o7x6ao`. **Re-points their 2 existing links** from the Programme `n-epljri` to the group.                                                                                   | ok       |
| G2    | Musikkteori         | N5, N6                                      | Studieleder musikkteori (NEW, see Q3). PDF: its PU is PUMM, shared with MA musikkped. (NEW)                                                                                                                                          | ok       |
| G3    | Frie studier        | N25, N26 (+ N27 if you follow the PDF)      | Studieleder "FRIBA, FRIMA" `n-ct9vhx` + PU IJ/folkemusikk/FRI- `n-0qjqhe`                                                                                                                                                            | ok       |
| G4 ✏️ | Pedagogiske studier | N7–N15, minus whatever you assign elsewhere | Studieleder "Pedagogiske studier" `n-epbblr` + PU pedagogiske programmer `n-6icc3n`. **Option a:** new group, re-point the placeholder's 2 links to it, delete placeholder `n-snlxdy`. **Option b:** keep the placeholder, no group. | ok       |

The existing groups Kirkemusikk, Komposisjon, Dirigering, Utøvende klassisk and Utøvende IJ/folkemusikk stay as they are. Some N rows below add members to them.

---

## C. New Programmes (27)

Studieleder and PU columns show the docx-based defaults. In an existing group, the PU usually already covers the Programme through the group's link; for the utøvende groups, Studieledere are linked per Programme, so the row lists them.

> **Done, 2026-12-11, commit `d2fb564`.** You asked for the Programmes only, without Responsible for. The "Studieleder" and "PU" columns below were **not** applied. All 27 Programmes were added, with the names, types and Students shown, in a new band below the existing Programmes.
> - Their groups:
>   - **Pedagogiske studier (G4):** N12–N15
>   - **Frie studier (G3):** N25, N26
>   - **Musikkteori (G2):** N6
>   - **New group "Videreutdanninger"** `n-ebljms`: N2, N3, N17, N18, N27
> - **Ungrouped, waiting for your decision:**
>   - VUs that could go in Videreutdanninger or another group: N1, N4, N5, N16
>   - Pedagogical or not: N10, N11
>   - Pedagogical non-VUs: N7, N8, N9
>   - MA utøving programmes: N19–N24
> - Membership in G3 and G4 carries their existing group links: FRIBA/FRIMA count under their Studieleder and PU, and N12–N15 under Studieleder Pedagogiske studier and PU pedagogiske programmer.

Group ids for the rows below: Videreutdanninger `n-ebljms`, G1 Musikkterapi `n-9j1ei3`, G2 Musikkteori `n-du0mq0`, G3 Frie studier `n-y7nsix`, G4 Pedagogiske studier `n-65jf3g`.

**Note on G4:** a link to a group makes its Studieleder Responsible for every Programme in it. So N7 (MA musikkped.) and N8 (PPU), which get their own Studieleder, must stay **outside** G4. Only their PU link goes to PU pedagogiske programmer. The same goes for N10/N11 if they get their own Studieleder.

| # | PDF name | Name in data | Type | Students | Group | Studieleder (default) | PU (default) | PDF says | Decision |
|---|---|---|---|---|---|---|---|---|---|
| N1 | Musikk og helse videreutdanning | Musikk og helse | VU | 38 | Musikkterapi (G1) | via group | via group | same | |
| N2 | Videreutd. Location recording | Location recording | VU | 9 | – ✏️ | MA IJ/folk `n-a6v60t` (docx "Master utøving 2"; alternatively FRI) | PU IJ/folk/FRI- `n-0qjqhe` | Komposisjon group | |
| N3 | Videreutdanning jazzkomp. | Jazzkomposisjon | VU | 4 | – ✏️ | MA IJ/folk `n-a6v60t` (alternatively FRI) | `n-0qjqhe` | Komposisjon group | |
| N4 | Videreutdanning rytmisk ens.ledelse | Rytmisk ensembleledelse | VU | 6 | Dirigering | via group | via group | same | |
| N5 | Videreutd. musikkteori og musikkhistorie | Musikkteori og musikkhistorie | VU | 2 | Musikkteori (G2) | NEW (Q3) | NEW (PUMM) | same | |
| N6 | Master praksisorientert musikkanalyse | Praksisorientert musikkanalyse | MA | 9 | Musikkteori (G2) | NEW (Q3) | NEW (PUMM) | same | |
| N7 | Musikkpedagogikk master | Musikkpedagogikk | MA | 23 | – (own Studieleder) | NEW "master mus.ped." (Q3) | PU ped. programmer `n-6icc3n` | PU = PUMM (NEW), not PUMP | |
| N8 | Praktisk-pedagogisk utdanning PPU | PPU | Other | 48 | – (own Studieleder) | NEW "PPU" (Q3) | `n-6icc3n` | same | |
| N9 | Bachelor musikkpedagogikk | Musikkpedagogikk | BA | 53 | – ✏️ | BA Utøvende klassisk `n-s82qvh` **and** BA Utøvende IJ/folk `n-63w7ca` (docx: "utøvende med MP"); Fagkontakt "PPU for utøvende med MP" `n-od1ady` | `n-6icc3n` (PDF: PUMP "inkl. ansvar for PPU i BAMP") | Own Studieleder MP (NEW) | |
| N10 | Kulturledelse videreutdanning | Kulturledelse | VU | 24 | – ✏️ | none (docx: own Studieleder or contact, 2%; "egne utvalg") | none | Ped. VU Studieleder, PUMP (G4) | |
| N11 | Kulturelt entreprenørskap videreutd. | Kulturelt entreprenørskap | VU | 27 | – ✏️ | none (as N10) | none | G4 | |
| N12 | Videreutdanning Musikk 1, 11.–13. trinn | Musikk 1, 11.–13. trinn | VU | 6 | G4 | via G4 | via G4 | same | |
| N13 | Veilederutdanning for praksisveiledere | Veilederutdanning for praksisveiledere | VU | 10 | G4 | via G4 | via G4 | same | |
| N14 | Digital didaktikk i musikkunderv. | Digital didaktikk i musikkundervisning | VU | blank | G4 | via G4 | via G4 | same | |
| N15 | Kulturelt mangfold i musikkunderv. | Kulturelt mangfold i musikkundervisning | VU | 8 | G4 | via G4 | via G4 | same | |
| N16 | Videreutd. barnekorledelse | Barnekorledelse | VU | blank | Dirigering ✏️ (docx "evt") | via group | via group | G4 | |
| N17 | Videreutdanning samtidsmusikk | Samtidsmusikk | VU | 6 | – ✏️ | MA Utøvende klassisk `n-s48qoc` (docx, marked "?") | PU utøvende klassisk `n-mwcxx0` | Studieleder BA utøving, PUBU | |
| N18 | Videreutd. impro.basert samtidsmusikk | Improvisasjonsbasert samtidsmusikk | VU | 3 | – ✏️ | MA Utøvende klassisk `n-s48qoc` (docx "?") | `n-mwcxx0` | as N17 | |
| N19 | Master utøving med musikkforskning | Utøving med musikkforskning | MA ✏️ (or a Variant) | 7 | Utøvende IJ/folkemusikk | MA IJ/folk `n-a6v60t` | via group | one MA utøving Studieleder | |
| N20 | Master utøving akk. og kammermusikk | Akkompagnement og kammermusikk | MA ✏️ (or a Variant) | 2 | Utøvende klassisk | MA Utøvende klassisk `n-s48qoc` | via group | as N19 | |
| N21 | Master utøving operarepetitør | Operarepetitør | MA ✏️ (or a Variant) | 2 | Utøvende klassisk | `n-s48qoc` | via group | as N19 | |
| N22 | Den komponerende musiker (NoCom) | NoCom – Den komponerende musiker | MA | 6 | Utøvende IJ/folkemusikk | `n-a6v60t` | via group | as N19 | |
| N23 | ECMAster – European Chamber Music | ECMAster | MA | blank | Utøvende klassisk | `n-s48qoc` | via group | as N19 | |
| N24 | Artist diploma | Artist Diploma | Other | 4 | Utøvende klassisk | `n-s48qoc` | via group | as N19 | |
| N25 | Det frie bachelorstudiet | FRIBA | BA | 20 | Frie studier (G3) | via group | via group | same | |
| N26 | Det frie masterstudiet | FRIMA | MA | 7 | Frie studier (G3) | via group | via group | same | |
| N27 | Videreutd. Live Electronics | Live Electronics | VU | 5 | – ✏️ | MA IJ/folk `n-a6v60t` (docx; alternatively FRI) | `n-0qjqhe` | Frie studier (G3) | |

---

## D. Notes from the sources (not imported, for later)

- **Programkontakt FTE in the docx:**
  - MA programmes: ECMAster 2%, Artist Diploma 1%, Operarepetitør 1%, Akk./kammer 1%, Musikkforskning 2%, NoCom 2%
  - Performance VU: Samtidsmusikk 2%, Impro samtids 1%, Dir./ens.led. 0%, Rytmisk 2%, Barnekor 2%
  - Composition and technology VU: Jazzkomp 1%, Live El. 2%, VU komp 2%, Location rec. 1%
  - Pedagogical VU: 2% each
  - Other VU: Musikk og helse 6%, Kulturledelse 2%, Entreprenørskap 2%
- The PDF total for MA utøving is 129 on page 1 and 123 on page 3; the rows above follow page 3's per-programme figures.
- Student counts are 2025–26 heads.
- Studieleder FTEs in nmh-v1 follow your docx. This import doesn't touch them.
