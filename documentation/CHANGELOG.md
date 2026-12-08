# InDesign IndexLink

## Changelog

All notable changes to InDesign IndexLink are recorded in this file.

The entries below summarize the development history leading to version 0.4.4. Earlier versions were iterative development builds; the notes are a concise record of the changes made during development rather than a guarantee that every intermediate build was a public release.

## [0.4.4] - 2026-12-09

- Removed non-ASCII punctuation from generated log and status text to avoid character-encoding artefacts in environments that displayed characters incorrectly.
- Simplified deferred-reference logging: the number of references deferred to another batch is recorded, without writing every deferred reference individually to the current batch log.
- Retained detailed logging for references selected for the current batch.
- Retained page-based batching, progress reporting and the option to stop after the current check.
- Retained independent destination creation for each hyperlink and unique naming safeguards.

## [0.4.3] - Development build

- Addressed object-name collisions encountered while creating destinations and hyperlinks.
- Changed the reference separator in status and log output to the ASCII form `==>` to avoid encoding problems with arrow characters.

## [0.4.2] - Development build

- Changed destination creation so that each hyperlink receives its own destination rather than reusing a destination object.
- Removed attempts to set or inspect the destination `hidden` property as though it were writable.
- Updated internal and external Book destination handling.

## [0.4.1] - Development build

- Attempted to address InDesign's handling of hidden page destinations and destination reuse.
- This build exposed a compatibility problem: destinations reported as private or hidden could not be made shareable by the script. The approach was subsequently revised in 0.4.2.

## [0.4] - Development build

- Added page-based batch processing, including batch sizes of 1, 2, 3, 5 and 10 index pages.
- Added a progress window and a control to stop after the current check.
- Improved processing for larger indexes and reduced repeated work when checking existing hyperlinks.

## [0.3] - Development build

- Added detailed, timestamped run logs.
- Expanded reporting of detected references, processing outcomes, unmatched references, ambiguous references and errors.
- Added a run summary with the location of the log file.

## [0.2] - Development build

- Expanded processing beyond the initially selected frame to the complete parent story, including threaded frames.
- Added support for multiple selected, independent text frames or stories.
- Added an option to process all text stories in the active document.
- Added target resolution against an InDesign Book.

## [0.1] - Initial development build

- Introduced the initial automated index-reference detection and hyperlink creation workflow.

---

Copyright © 2026 Amarjyoti Dutta. All rights reserved.
