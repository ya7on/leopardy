---
name: asd-ste100
description: Write and examine English documentation and code comments for Leopardy with ASD-STE100 Issue 9. Use this skill for Markdown, AGENTS.md, GDScript documentation, TypeScript comments and SQL comments. Do not use it for UI strings, executable code or chat replies.
---

# Write and examine technical English

1. Read the applicable [writing rules](references/writing-rules.md).
2. Find the reader, the task and the component that does each operation.
3. For an inspection, examine each sentence in the specified text. Include text without changes.
4. For new text or a change, examine each new or changed sentence in its paragraph.
5. Use the [project glossary](references/glossary.md) and the [dictionary](dictionary.json) for the word checks.
6. Compare the result with the source. Examine the conditions, units, limits and sequence of operations.
   Find the conditions in which an instruction is not applicable.
7. Examine the commands, links and examples. Compare the descriptions and comments with the code and tests.

## Word checks

From the repository root, this command shows three dictionary entries.

```sh
grep -E '^  "(access|change|perform)":' .agents/skills/asd-ste100/dictionary.json
```

1. Find the part of speech and the meaning in the sentence.
2. Examine the full expression first. For example, look for `make sure` before `make`.
   For `provided that`, examine `provided (that)`.
   Examine `as long as` before the pattern `as ... as`.
   If the full expression has the applicable meaning, use its entry.
   If you compare lengths, use the pattern.
   For “prevent the door from opening”, examine `prevent (from)` before `prevent`.
3. Use the lowercase headword as the JSON key. For other forms, also examine the `forms` arrays.
   If you cannot find a verb form, examine the full expression with the base form of the verb.
   For example, for `carried out`, examine `carry out`. A dictionary key does not give approval for all forms.

   For a plural noun, examine the singular entry. Countable nouns can have a plural unless the entry gives a restriction.
   To compare with `more` or `most`, examine the base adjective or adverb.
4. For each entry, examine the meaning and all restrictions in `usage`.
   Examine `otherSenses` and `contexts` for other meanings.
   An entry without approval can include permitted expressions in `usage`.
5. If an approved word gives the necessary meaning accurately, use it in its approved role.
6. For a technical meaning, examine rules 1.5 thru 1.13.
   Do this also for a missing entry, a different meaning or `approved: false`.
   Find the applicable category and the function of the term.
   For a technical verb, first make sure that an approved verb cannot give the same information accurately.
   Do not add a general word to the glossary to get approval.
7. If there is no entry and no applicable technical category, write the sentence again with approved words.
8. If you cannot use the word in this context, examine the applicable alternatives and instructions.
   For an entry, examine `usage`, `alternatives` and `rewrite`.
   If the instruction in `rewrite` is applicable, obey it. Use an alternative only if it gives the necessary meaning.
   If no alternative gives the same meaning, write the sentence again.
   Make sure that the new sentence keeps each requirement and prohibition.
9. Examine the new sentence again. Compare the meanings of the two sentences.

## Dictionary fields

| Key | Function |
| --- | --- |
| `n`, `v`, `adj`, `adv` | Noun, verb, adjective, adverb |
| `art`, `conj`, `prep`, `pron` | Article, conjunction, preposition, pronoun |
| `phrase`, `prefix` | Expression or prefix |
| `page` | PDF page in [Issue 9](README.md) |
| `approved`, `sense` | Approval for this part of speech and a short description of the approved meaning |
| `forms` | Other spellings for lookup |
| `verbForms` | Forms in their grammatical roles. A missing role does not give approval for a new form. |
| `usage` | Restrictions, permitted expressions or other information |
| `otherSenses`, `contexts` | Alternatives for different meanings and the context for each alternative |
| `alternatives`, `rewrite` | Possible changes to a word or sentence. The marks `tn` and `tv` identify technical nouns and technical verbs. |
| `seeAlso` | Examine the related entry. A reference does not give approval for a different word. |

For approved verbs, examine `verbForms` before you use a form.
The keys `base`, `thirdPerson`, `past` and `participle` give the base form, third-person singular, simple past and past participle.
For `be`, examine the `present` and `past` arrays. For modal verbs, examine `modal` and the applicable restrictions.
Use `forms` only to find entries.

The tables on pages 149–433 have 879 approved entries and 1,319 entries without approval.
Page 131 gives different totals for words.
Page 262 gives two entries for the verb `get`. The JSON file has one.
The JSON file has 1,993 headwords. The entries give summaries. They do not include all the examples and notes in Part 2.

## Examples for an inspection

| Text or input | Expected result |
| --- | --- |
| “Do a check.” / “Check the file.” | Use `check` as a noun. For the second sentence, write “Examine the file.” |
| “Press F5.” / “Save the file.” | Keep the computer operations. Refer to rule 1.12, category 2. |
| “Follow the instruction.” / “The signal follows the update.” | Write “Obey the instruction.” Keep `follows` for the sequence. |
| `faint` / `bright` | Do not change `faint` to `bright`. The reference does not give the same meaning. |
| `select` / `set` | For a selection, use `select`. For an adjustment, use `set`. |
| `periodically` / `short` | Give the interval for `periodically`. For `short`, if it is possible, give the length or time. |
| `progress` | The noun has a reference to `in progress`. The verb gives `continue`. |
| `get` / `got` / `gotten` | Use `get` for acquisition. Use `got` for the simple past. Do not use `gotten`. |
| `read` / `put` | The entry for `read` includes a past participle. The entry for `put` does not. |
| `checks` / `more accurate` / `provided that` | Examine `check` as a noun, `accurate` as an adjective and `provided (that)` as a conjunction. |
| `common` / `cross` | The alternatives `same` and `across` have adverb labels here. Their entries do not give adverbs. Change the sentence. |
| `activate` / `activates` | The example on page 154 and the list of forms do not agree. Give the page number and the problem. |
| “The result is uncertain.” | There is no entry for `uncertain`. If the result is not known, use `unknown`. If the meaning is not clear, tell the user. |
| “The quantity of players is three.” | Read `usage` for `quantity`. Write “The number of players is three.” |
| “Prevent the door from opening.” | Keep the prohibition. Write “Do not let the door open.” |
| “Do not prevent the door from opening.” | Keep the permission. Write “Let the door open.” |
| `has to` / `performs` | Examine `have to` before `have`. Examine `perform` for `performs`. |
| “As long as the game is active, …” / “The rod is as long as the tube.” | For the time interval, use `while`. Keep “The rod is as long as the tube.” |
| `drink` / `eat` / `swallow` | Examine `usage`. For safety instructions, use `swallow`. Use `swallow` only in safety instructions. |
| “The cover is easily damaged.” | Keep `damaged`. Damage is possible. The cover can be in good condition. |
| “The results point to an error.” | The verb `point` does not give a position or direction here. Write “The results show that an error is possible.” |
| `as necessary` / `as shown` | Keep these expressions. Examine `usage` for `as` as a conjunction. |
| `game-board-tile-position` | Do not connect four words with hyphens. Write “the position of the tile on the board”. |
| `1. Examine file A12.` | Count three words. Do not count the step number. |
| 26 words in parentheses in a description | Count one word in the outer sentence. The sentence in parentheses is too long. |

## Requirements for changes

- Keep each recommendation, requirement and prohibition at the same level.
- Use different paragraphs for procedures and descriptions. Give the prerequisites before the applicable step.
- Do not change code, commands, paths, identifiers, quoted strings or UI labels.
- Keep Markdown links and anchors. If a heading changes, examine the links to this heading.
- Keep comment markers, indentation, documentation tags and tool directives, for example `// @ts-types`.
- In a code comment, give the function or effect. For a signal, give the event that causes it.

## Inspection results

For each problem, give the file, line, effect and recommended correction.
For a language problem, give the rule number.
For a word problem, give the dictionary entry. If there is no entry, tell the user.
For a technical problem, refer to the code or test.
If you are not sure about a meaning or rule, tell the user.
Do not edit files without an instruction from the user to make the changes.
