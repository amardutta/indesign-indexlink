# InDesign IndexLink

## Installation Guide

**Version documented:** 0.4.4  
**Script format:** Adobe InDesign ExtendScript (`.jsx`)  
**Copyright:** Copyright © 2026 Amarjyoti Dutta. All rights reserved.

---

## 1. Before you begin

InDesign IndexLink is an ExtendScript utility for creating hyperlinks from page references in a back-of-book index to the corresponding pages in an Adobe InDesign document or an InDesign Book.

You will need:

- Adobe InDesign with support for running ExtendScript (`.jsx`) scripts.
- The InDesign IndexLink `.jsx` script.
- An InDesign document containing the index text.
- If you intend to resolve references across a Book, an InDesign Book (`.indb`) with its component documents available.

The script operates on index text in InDesign text frames. It does not import an index from an external Word, PDF or spreadsheet file.

## 2. Install the script

1. Download the InDesign IndexLink `.jsx` file from the project's GitHub repository or its Releases page.
2. Open Adobe InDesign.
3. Open the **Scripts** panel. Depending on your workspace, this is normally available from **Window > Utilities > Scripts**.
4. In the Scripts panel, right-click the **User** folder and choose the command that reveals the folder in your operating system's file manager (for example, **Reveal in Explorer** on Windows or **Reveal in Finder** on macOS).
5. Copy the downloaded `.jsx` file into the **Scripts Panel** folder opened by InDesign.
6. Return to InDesign. If the script does not appear in the Scripts panel, refresh the panel or restart InDesign.

The script should now appear under the **User** section of the Scripts panel.

## 3. Prepare your InDesign document

Before running the script:

1. Save the InDesign document.
2. Make a duplicate of the document or create a separate working copy. Do not use the only production copy for your first run.
3. Check that the index is composed of editable InDesign text, not an image or outlined text.
4. Confirm that the page references in the index correspond to page labels in the target document or Book.
5. If the index uses several independent, unthreaded text frames, identify all frames that contain index text.

### Selecting the index text

Use the **Selection tool** (the black arrow) to select the index text frame or frames before running the script.

- **Threaded index:** Select one frame in the threaded story. IndexLink processes the complete parent story, including its threaded frames.
- **Independent frames or columns:** Select every relevant, independent index frame. Use Shift-click or a selection marquee where appropriate.

Do not select a group or a graphic in place of the actual text frames.

## 4. Run the script

1. Open the InDesign document containing the index.
2. Select the appropriate index text frame or frames.
3. In the Scripts panel, double-click **InDesign IndexLink** (or the name of the `.jsx` file as it appears in the panel).
4. Follow the on-screen processing options.

The script asks you to choose the text scope and the target against which page references should be resolved. It then offers a choice between processing the full selected index and processing a page batch.

For detailed instructions on these options, see the [User Guide](User_Guide.md).

## 5. Log files

IndexLink creates a timestamped `.log` file for each run. The log is saved in the same folder as the active InDesign document. If the document has not been saved, the script uses the Desktop as the fallback location.

The log records run information, the selected processing scope, batch information, detected references and their outcomes, and relevant warnings or errors. References deferred to another batch are represented by a count; they are not individually written to the current batch's log.

Keep the log with the working document when investigating a problem or reporting an issue.

## 6. Updating the script

To install a newer version, replace the existing `.jsx` file in the Scripts Panel folder with the newer release. If InDesign is open, refresh the Scripts panel or restart InDesign so that the updated script is loaded.

Keep a copy of the previous script if you need to roll back.

## 7. Important precautions

- Always test on a duplicate of the InDesign document first.
- Check that the page labels resolve as expected before relying on the generated links.
- Review the run summary and log, including unmatched references, ambiguous page labels and errors.
- Test a representative selection of the resulting hyperlinks in InDesign before using the file for production.
- Re-run the script in manageable batches for large indexes or on slower computers.

## 8. Compatibility note

IndexLink is an ExtendScript (`.jsx`) script. Its behaviour depends on the InDesign application and document structure. The script has been syntax-checked, but successful syntax checking does not replace testing in the specific InDesign version and production environment in which it will be used.

---

Copyright © 2026 Amarjyoti Dutta. All rights reserved.
