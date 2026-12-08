# InDesign IndexLink

**Automated index hyperlinking for Adobe InDesign**

InDesign IndexLink is an Adobe InDesign ExtendScript utility that automates the creation of hyperlinks from back-of-book index page references to their corresponding pages in an InDesign document or Book.

The script is designed to simplify a time-consuming production task, particularly in large academic and professional textbooks where indexes may contain hundreds or thousands of page references.

## Features

- **Automatic reference detection:** Identifies page references in index entries.
- **InDesign Book support:** Resolves references across documents in an InDesign Book.
- **Batch processing:** Process the entire index, selected pages, page ranges or smaller batches.
- **Progress monitoring:** Displays processing progress and allows the user to stop after the current check.
- **Hyperlink creation:** Creates native InDesign hyperlinks to corresponding pages.
- **Error reporting:** Identifies unmatched references, ambiguous matches and hyperlink creation errors.
- **Processing logs:** Generates detailed logs to help review and troubleshoot the results.

## Requirements

- Adobe InDesign with ExtendScript support.
- An InDesign document containing the index.
- For Book workflows, the relevant InDesign Book and its component documents.

## Installation

1. Download the latest `.jsx` file from the [Releases](../../releases) section.
2. Open Adobe InDesign.
3. Open **Window > Utilities > Scripts**.
4. Right-click the **User** folder and select **Reveal in Explorer** (Windows) or **Reveal in Finder** (macOS).
5. Copy the downloaded `.jsx` file into the User Scripts folder.
6. Return to InDesign and run InDesign IndexLink from the Scripts panel.

## Basic Usage

1. Open the InDesign document containing the index, or open the relevant InDesign Book.
2. Run InDesign IndexLink from the Scripts panel.
3. Select the processing scope and batch settings.
4. Allow the script to identify and process the index references.
5. Review the processing summary and generated log.
6. Inspect the resulting hyperlinks before finalising the document.

**Important:** Always work on a duplicate of your InDesign document before running the script. Review the generated hyperlinks and any reported errors before using the document for production.

## Releases

Download the latest version from the [Releases](../../releases) page.

The initial public release is **v0.4.4**.

## Licence

Released under the MIT License. See [LICENSE](LICENSE) for details.

## Author

**Developer:** [Amarjyoti Dutta](https://github.com/amardutta)  
**Repository:** [github.com/amardutta/indesign-indexlink](https://github.com/amardutta/indesign-indexlink)

---

*InDesign IndexLink is an independent publishing utility and is not affiliated with or endorsed by Adobe.*
