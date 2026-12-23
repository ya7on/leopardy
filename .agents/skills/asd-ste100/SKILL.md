---
name: asd-ste100
description: Write and review English documentation and explanatory code comments for Leopardy with ASD-STE100 Issue 9. Use for Markdown, AGENTS.md, GDScript documentation, TypeScript comments and SQL comments. Exclude UI strings, executable code and chat replies.
---

# Write and review technical English

1. Read the applicable [writing rules](references/writing-rules.md).
2. Identify the reader, the task and the component that does each operation.
3. Use different paragraphs for instructions and descriptions. Give each prerequisite before the applicable step.
4. Examine the [Leopardy terms](references/glossary.md) before you select a technical noun or verb.
5. Use the [dictionary](dictionary.json) to examine the other words in each changed sentence.
6. Compare the result with the source. Examine the conditions, exceptions, units, limits and order of operations.

For a review request, give the file, line, rule number and proposed correction.
Do not edit files unless the user requests changes.

## Dictionary lookup

Use the lowercase headword as the JSON key. Examine a full phrase before its individual words.
For example, look for `make sure` before `make`. For an inflected word, also search the `forms` arrays.
Examine the part of speech in the sentence. One headword can have different results for different parts of speech.

From the repository root, this command shows three examples. You can also search the file directly.

```sh
grep -E '^  "(access|change|perform)":' .agents/skills/asd-ste100/dictionary.json
```

- The keys `n`, `v`, `adj` and `adv` identify nouns, verbs, adjectives and adverbs.
- The keys `art`, `conj`, `prep` and `pron` identify articles, conjunctions, prepositions and pronouns.
- The keys `phrase` and `prefix` identify expressions and prefixes.
- For `approved: true`, compare the intended meaning with `sense`. Examine `forms` for other forms.
  The field `otherSenses` gives alternatives for different meanings. For example, use `get` to mean “obtain”.
  Use `become` for a change of state.
- For `approved: false`, use an applicable entry in `alternatives` or follow the `rewrite` instruction.
  In an alternative, `tn` identifies a technical noun and `tv` identifies a technical verb.
  Examine the new sentence again. An alternative can have a different part of speech.
- If a word or part of speech is missing, examine rules 1.5–1.13. If no category applies, change the sentence.
  Do not add a general word to the glossary to bypass this check.

The field `page` gives the PDF page number in [Issue 9](README.md).
The dictionary combines the two verb entries for `get` on page 262.
It keeps the different meanings in `sense` and `otherSenses`.
The tables on pages 149–433 have 879 approved entries and 1,319 unapproved entries before this combination.
The introduction gives different totals for words. Do not use those totals as counts of entries.

Examine the target entry before you use an alternative.
For example, the entries for `common` and `cross` give `same` and `across` as adverbs.
The entries for `same` and `across` do not include adverbs. Change the sentence in these cases.
If the table gives only the base form of a verb, do not infer other forms.
A word match alone cannot show that a sentence conforms to Issue 9.

## Keep the same contract

- Keep the same requirements. Do not change a recommendation into a command or remove a prohibition.
- Do not change code, commands, paths, identifiers, quoted strings or UI labels.
- Keep Markdown links and anchors. Examine incoming links if a heading changes.
- Keep comment markers, indentation, documentation tags and tool directives such as `// @ts-types`.
- In a code comment, explain the purpose or effect. For a signal, identify the event that causes it.
- If you cannot confirm a meaning or a rule, identify the uncertainty in the review.
