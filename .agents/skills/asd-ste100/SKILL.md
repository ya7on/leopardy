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
6. Compare the result with the source. Examine conditions, exceptions, units, limits and the sequence of operations.
7. Examine the commands, links and examples. Compare the descriptions and comments with the code and tests.

## Word checks

From the repository root, this command shows three dictionary entries.

```sh
grep -E '^  "(access|change|perform)":' .agents/skills/asd-ste100/dictionary.json
```

1. Find the part of speech and the meaning in the sentence.
2. Examine the full expression first. For example, look for `make sure` before `make`.
   For `provided that`, examine `provided (that)`. For comparisons, examine the pattern `as ... as`.
3. Use the lowercase headword as the JSON key. For other forms, also search the `forms` arrays.
   For a plural noun, examine the singular entry. Countable nouns can have a plural unless the entry gives a restriction.
   For a comparison with `more` or `most`, examine the base adjective or adverb.
4. If an approved word gives the necessary meaning accurately, use that word in its approved role.
5. For a technical meaning, examine rules 1.5 thru 1.13.
   Do this also for a missing entry, a different meaning or `approved: false`.
   Identify the applicable category and the function of the term.
   For a technical verb, first make sure that an approved verb cannot give the same information accurately.
6. If there is no applicable category or approved meaning, examine `usage`, `alternatives` and `rewrite` together.
   Use an applicable alternative or obey the instruction in `rewrite`.
   Do not add a general word to the glossary to get approval.
7. Examine the new sentence again. A different part of speech can make a different sentence construction necessary.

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
| `usage` | Restrictions, permitted uses or other information |
| `otherSenses`, `contexts` | Alternatives for different meanings and the context for each alternative |
| `alternatives`, `rewrite` | Possible changes to a word or sentence. The marks `tn` and `tv` identify technical nouns and technical verbs. |
| `seeAlso` | Examine the related entry. A reference does not give approval for a replacement. |

For approved verbs, examine `verbForms` before you use a form.
The keys `base`, `thirdPerson`, `past` and `participle` give the base form, third-person singular, simple past and past participle.
For `be`, examine the `present` and `past` arrays. For modal verbs, examine `modal` and the applicable restrictions.
Use `forms` only to find entries.

The tables on pages 149–433 have 879 approved entries and 1,319 entries without approval.
Page 131 gives different totals for words.
The dictionary has one entry for the two uses of `get` as a verb on page 262.
It has 1,993 headwords. The entries give summaries. They do not include all the examples and notes in Part 2.

## Examples for an inspection

| Text or input | Expected result |
| --- | --- |
| “Do a check.” / “Check the file.” | Use `check` as a noun. For the second sentence, write “Examine the file.” |
| “Press F5.” / “Save the file.” | Keep the computer operations. Refer to rule 1.12, category 2. |
| “Follow the instruction.” / “The signal follows the update.” | Write “Obey the instruction.” Keep `follows` for the sequence. |
| `faint` / `bright` | Do not replace `faint` with `bright`. The reference does not give the same meaning. |
| `select` / `set` | For a selection, use `select`. For an adjustment, use `set`. |
| `periodically` / `short` | Give the interval for `periodically`. For `short`, give the length or time if possible. |
| `progress` | The noun has a reference to `in progress`. The verb gives `continue`. |
| `get` / `got` / `gotten` | Use `get` for acquisition. Use `got` for the simple past. Do not use `gotten`. |
| `read` / `put` | The entry for `read` includes a past participle. The entry for `put` does not. |
| `checks` / `more accurate` / `provided that` | Examine `check` as a noun, `accurate` as an adjective and `provided (that)` as a conjunction. |
| `common` / `cross` | The alternatives `same` and `across` have adverb labels here. Their entries do not give adverbs. Change the sentence. |
| `activate` / `activates` | The example on page 154 and the list of forms do not agree. Give the page number and the problem. |
| 26 words in parentheses in a description | Count one word in the outer sentence. The sentence in parentheses is too long. |

## Requirements for changes

- Keep each recommendation, requirement and prohibition at the same level.
- Use different paragraphs for procedures and descriptions. Give the prerequisites before the applicable step.
- Do not change code, commands, paths, identifiers, quoted strings or UI labels.
- Keep Markdown links and anchors. If a heading changes, examine the links to that heading.
- Keep comment markers, indentation, documentation tags and tool directives, for example `// @ts-types`.
- In a code comment, give the function or effect. For a signal, give the event that causes it.

## Inspection results

For each problem, give the file, line, effect and proposed correction.
For a language problem, give the rule number and the applicable dictionary entry.
For a technical problem, refer to the code or test.
If you are not sure about a meaning or rule, tell the user.
Do not edit files without an instruction from the user to make the changes.
