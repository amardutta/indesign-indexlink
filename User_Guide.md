# InDesign IndexLink

## User Guide

**Version documented:** 0.4.4  
**Script format:** Adobe InDesign ExtendScript (`.jsx`)  
**Copyright:** Copyright © 2026 Amarjyoti Dutta. All rights reserved.

---

## 1. What IndexLink does

InDesign IndexLink automates the creation of hyperlinks from page references in an index to the corresponding pages in an Adobe InDesign document or an InDesign Book.

It reads index text from selected InDesign text frames (or, if requested, all text stories in the active document), identifies page-reference tokens, resolves those references against the selected target and creates hyperlinks for references that resolve uniquely.

The script is intended to reduce the manual work involved in linking a back-of-book index. It does not replace editorial review: the resulting links and the run report should be checked before the document is released.

## 2. Index formatting expected by the parser

The current parser uses a deliberately specific pattern to identify page references. In the index paragraph, references should be separated from the index text by a **tab, comma or semicolon**. Multiple references should be separated by commas or semicolons.

The parser recognizes:

- Arabic page labels, such as `24` or `136`.
- Roman-numeral page labels, such as `xii` or `xiv`.
- Page-reference ranges using a hyphen, en dash or em dash.
- Abbreviated Arabic ranges, such as `134-52`, where the abbreviated endpoint is expanded to `152` for resolution.

Both visible endpoints of a recognized range are linked independently. For example, in `134-52`, IndexLink attempts to link `134` and `52` (resolved as page label `152`).

### Illustrative formats

These examples show the kind of punctuation and separation the parser is designed to recognize:

```text
Behavioural economics<TAB>24, 36, 51-58
Market segmentation<TAB>112; 119; 134-52
Risk management<TAB>xii, xiv, 18
```

`<TAB>` above represents a tab character; it is not text that should be typed into the index.

The parser is not a general-purpose natural-language index parser. Unusual punctuation, nested subentries, notes attached directly to page numbers or other non-standard reference formats may not be recognized as intended. Check the log and inspect the index formatting if expected references are not detected.

## 3. Select the index text

Before running IndexLink, select the relevant index text frame or frames with InDesign's Selection tool (black arrow).

- If the index is one threaded story, selecting one frame is sufficient. The complete parent story is processed, including its threaded frames.
- If the index is made up of independent, unthreaded frames or columns, select all the relevant frames. A frame that is not selected may be omitted when processing the selected-story scope is used.

The script reports how many frames and distinct stories are in the selection.

## 4. Processing options

The first options dialog provides two choices for the text scope:

### Process selected frame story/stories

Processes the complete story or stories associated with the selected text frames. This is the normal choice when you have selected the index text frames specifically.

Threaded frames belonging to the same story are processed as one story. Selecting several frames from the same threaded story does not cause that story to be processed repeatedly.

### Process all text stories in the active document

Processes all text stories in the active InDesign document. Use this only when appropriate, such as when the active file is a dedicated index document containing independent index frames or columns.

**Caution:** If the active document contains other text (for example, front matter, running text or notes), this option may cause the script to inspect that text as well. Prefer the selected-story option unless you have a reason to process the entire document.

## 5. Choose where page references are resolved

IndexLink offers two target scopes:

### Active document only

Resolves page labels against the pages in the active InDesign document. Choose this when the index and the pages being linked are in the same document.

### An InDesign Book

Resolves page labels against the documents in a selected, currently open InDesign Book. This is useful when the index is in a separate document from the book chapters.

To use Book mode:

1. Open the relevant `.indb` Book in InDesign.
2. Make sure its component documents are available.
3. Run IndexLink and select the Book option.
4. Choose the correct Book from the list.

Page labels must resolve uniquely in the chosen target. If a label occurs on more than one page in the target scope, IndexLink treats it as ambiguous and does not create a link for that reference.

## 6. Choose the processing batch

After identifying references, IndexLink offers two processing choices:

- **Process the entire selected index** - attempts to process all references identified for the selected text scope.
- **Process a batch of pages** - processes references located on a selected range of physical pages in the index document.

For batch processing, choose:

1. **Start at:** the first index page to process in this run.
2. **Number of pages:** 1, 2, 3, 5 or 10 pages.

The page number in this dialog refers to the physical position of the index page in the index document. It is not the page label of the destination being linked to.

The default batch size is one page. For a large index or a slower computer, start with one page and increase the batch size only after confirming that the workflow runs reliably.

To process the next batch, run the script again and choose the next starting index page. References outside the selected batch are deferred; the current run records their total count rather than listing each deferred reference individually.

## 7. Progress and stopping a batch

During processing, IndexLink displays a progress window. The **Stop after current check** control allows you to stop the run after the current reference check rather than continuing through the rest of the selected batch.

If you stop a run, review the summary and log to establish what was processed. Run the script again for the remaining index pages or batches as appropriate. Do not assume that a stopped run completed the entire index.

## 8. Understanding the results

At the end of a run, IndexLink displays a summary and saves a detailed log.

Depending on the run, the summary and log may report:

- References detected.
- References selected for the current batch.
- References deferred to another batch.
- Hyperlinks created.
- References that were not newly linked.
- Unmatched references.
- Ambiguous page labels.
- Errors encountered.
- Whether the user stopped the run.

A reference may fail to link because its page label is not present in the target, because the label is not unique, or because InDesign reports an error while creating the hyperlink or destination. Consult the log for the paragraph and reference involved.

### Unmatched references

An unmatched reference is one for which no corresponding page label was found in the selected target. Check the spelling and format of the page label, the target document or Book, and the index reference itself.

### Ambiguous page labels

An ambiguous reference occurs when the same page label is found more than once in the target scope. IndexLink does not choose arbitrarily between multiple matches. Review the document's page labels and Book structure, then resolve the ambiguity before relying on the link.

### References not newly linked

A reference that is not newly linked has not resulted in a new hyperlink in that run. Check the log and the document to determine whether it was already linked or otherwise skipped.

### Deferred references

Deferred references are outside the page batch selected for the current run. Their count is reported, but they are not individually listed in that batch's log. They should be processed when you run the corresponding later batch.

## 9. Review the hyperlinks

After processing:

1. Read the summary and open the timestamped log.
2. Investigate unmatched references, ambiguous labels and errors.
3. Navigate to a sample of linked index entries and test their hyperlinks.
4. Check both endpoints of representative page ranges.
5. Check links in the active document and, when using Book mode, links to pages in other Book documents.
6. Complete the remaining batches, if any.

Always perform this review on the working copy before transferring the links into a production document or releasing a PDF.

## 10. Troubleshooting

| Problem | Checks and suggested action |
|---|---|
| The script says no index text frames are selected | Select the actual text frame(s) with the Selection tool, then run the script again. |
| The selected object does not contain an accessible text story | Select a text frame, not a group, graphic or outlined text object. |
| Some independent index columns are missing | Select all relevant independent frames, or use the all-text-stories option only if the active document is dedicated to the index. |
| Expected page references are not detected | Check that the reference is separated from the index text by a tab, comma or semicolon and that multiple references use commas or semicolons. Check the log. |
| A reference is unmatched | Confirm that the destination page label exists in the active document or selected Book and that the index reference is correct. |
| A reference is ambiguous | Check for duplicate page labels in the target scope. IndexLink will not choose between multiple matches. |
| Book mode is unavailable | Open the `.indb` file in InDesign before running the script. |
| Processing takes too long | Use page batching. Start with one index page per run and increase the batch size cautiously. |
| The run was stopped | Review the summary and log, then run the script again for the remaining pages or batches. |
| The log file cannot be found | Look beside the active InDesign document. If the document was unsaved, check the Desktop. |

## 11. Known limitations and responsible use

- Page labels must resolve uniquely in the active document or selected Book.
- The parser recognizes the reference patterns described in this guide; it may not recognize every index style or unusual punctuation convention.
- A page-range endpoint is resolved independently. Check both endpoints of ranges, especially abbreviated ranges.
- Book mode depends on the Book and its component documents being available to InDesign.
- The script creates hyperlinks; it does not proofread or correct the index itself.
- Always review the output and retain the run log as part of your production quality-control process.

---

Copyright © 2026 Amarjyoti Dutta. All rights reserved.
