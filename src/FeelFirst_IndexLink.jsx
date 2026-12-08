/*
    FeelFirst IndexLink v0.4.4
    Adobe InDesign ExtendScript (.jsx)

    v0.4.4 fix:
    - Creates a fresh destination for EVERY hyperlink; destinations are never
      shared or cached. This is compatible with InDesign's private/hidden
      destination behaviour, where a hidden destination can serve one link.
    - Stops attempting to set/read hidden as a writable property; InDesign's
      current DOM exposes hidden as read-only.
    - Keeps the v0.4 batch processing, progress window, logging and source
      hyperlink lookup.
    - Uses explicitly unique names for internal page destinations and hyperlinks.
    - Seeds name checks with objects already present in the document, preventing
      collisions when the script is run more than once.
    - External Book destinations are created independently for each link.

    Improvements over v0.1:
    - Processes the COMPLETE parent story of every selected text frame.
      This includes all threaded frames and all columns belonging to that story.
    - Processes multiple selected, independent text frames/stories.
    - Deduplicates stories so a threaded story selected through several frames
      is processed only once.
    - Uses paragraph text objects as hyperlink sources, avoiding frame-local
      character-offset problems when a story flows across frames.
    - Writes a detailed timestamped run log beside the active document.
    - Offers page-based batches (one page by default, or 2/3/5/10 pages).
    - Shows a progress window and allows the user to stop a batch.
    - Builds an existing-hyperlink lookup once per run to avoid rescanning
      every hyperlink source for every candidate reference.
    - Logs every detected reference, including deferred, unmatched, ambiguous,
      skipped and failed references, with its complete index paragraph.

    Usage:
    - Use the Selection tool (black arrow).
    - Select one frame from a threaded index story, OR select all independent
      index frames (Shift-click / selection marquee where possible).
    - Run the script. Review the preview before creating links.

    Parsing assumptions:
    - Page references are separated from index text by a tab, comma or semicolon.
    - Multiple references are comma/semicolon separated.
    - Both visible endpoints of a range are linked.
    - Abbreviated Arabic ranges such as 134-52 resolve the endpoint as 152.
    - Page labels must resolve uniquely in the active document or selected Book.

    Test on a copy of the document first.
*/

(function () {
    if (app.documents.length === 0) {
        alert("Open the InDesign document containing the index, select its index text frame(s), and run FeelFirst IndexLink again.");
        return;
    }

    var sourceDoc = app.activeDocument;
    var runLog = [];
    var logFile = createLogFile(sourceDoc);
    var runStarted = new Date();
    runLog.push("FeelFirst IndexLink v0.4.4 -- Run log");
    runLog.push("Started: " + runStarted.toString());
    runLog.push("Active document: " + safeDocumentName(sourceDoc));
    runLog.push("Log file: " + logFile.fsName);
    runLog.push("================================================================");

    try {
    var selectedFrames = getSelectedTextFrames();
    if (selectedFrames.length === 0) {
        runLog.push("Run stopped: no index text frames were selected.");
        alert("Select one or more index text frames with the Selection tool (black arrow), then run the script.\n\nFor a threaded index, selecting just ONE frame is sufficient: v0.4.1 processes the entire threaded story.\nFor separate, unthreaded columns or pages, select ALL the relevant index frames using Shift-click.");
        return;
    }

    var stories = getUniqueStories(selectedFrames);
    if (stories.length === 0) {
        runLog.push("Run stopped: selected objects did not contain accessible text stories.");
        alert("The selected object(s) do not contain accessible text stories. Select the actual index text frame(s), not a group or graphic.");
        return;
    }

    var mode = chooseMode(stories.length, selectedFrames.length);
    if (!mode) { runLog.push("Run cancelled at processing-options dialog."); return; }
    if (mode.allStories) {
        stories = getUniqueStoriesFromDocument(sourceDoc);
        if (stories.length === 0) {
            runLog.push("Run stopped: no text stories were found in the active document.");
            alert("No text stories were found in the active document.");
            return;
        }
    }

    var book = null;
    if (mode.target === "book") {
        book = chooseBook();
        if (!book) { runLog.push("Run cancelled: no InDesign Book was selected."); return; }
    }

    var targetMap = {};
    var openedDocs = [];
    var mapWarnings = [];

    try {
        if (mode.target === "single") {
            addDocumentPagesToMap(sourceDoc, targetMap, mapWarnings);
        } else {
            buildBookPageMap(book, sourceDoc, targetMap, openedDocs, mapWarnings);
        }

        var candidates = [];
        var parseWarnings = [];
        var s, p;
        for (s = 0; s < stories.length; s++) {
            var paragraphs = stories[s].paragraphs;
            for (p = 0; p < paragraphs.length; p++) {
                parseParagraph(paragraphs[p], paragraphs[p].contents, targetMap, candidates, parseWarnings, s + 1, p + 1);
            }
        }
        runLog.push("Processing mode: " + (mode.allStories ? "All text stories" : "Selected story/stories"));
        runLog.push("Target scope: " + (mode.target === "book" ? "InDesign Book" : "Active document"));
        runLog.push("Selected frames: " + selectedFrames.length);
        runLog.push("Distinct stories: " + stories.length);

        if (candidates.length > 0) {
            var allCandidates = candidates;
            var batch = chooseBatch(allCandidates);
            if (!batch) { runLog.push("Run cancelled at page-batch selection."); return; }
            candidates = filterCandidatesForBatch(allCandidates, batch);
            runLog.push("Index pages containing references: " + batch.availablePages.length);
            runLog.push("Batch selection: " + batch.description);
            runLog.push("References detected in full selection: " + allCandidates.length);
            runLog.push("References selected for this batch: " + candidates.length);
            var deferredCount = allCandidates.length - candidates.length;
            runLog.push("References deferred to another batch (count only; not individually logged): " + deferredCount);
            if (candidates.length === 0) {
                alert("No recognised references fall within the selected batch. Choose a different index page or page range.");
                runLog.push("No references in selected batch.");
                return;
            }
            var deferred = 0;
            for (var dc = 0; dc < allCandidates.length; dc++) {
                if (!isCandidateInBatch(allCandidates[dc], batch)) {
                    allCandidates[dc].outcome = "Deferred (outside selected batch)";
                    deferred++;
                }
            }
        }

        if (candidates.length === 0) {
            var noMatch = "No recognised page references were found in the selected story/stories.\n\n" +
                "The script now reads the entire threaded story, not just the selected frame.\n\n" +
                "Expected examples:\nAccounting\\t45, 67, 125\nArtificial intelligence, 32-35, 108\n\n" +
                "Check that page references are separated from the index term by a tab, comma or semicolon.";
            if (parseWarnings.length) noMatch += "\n\nWarnings:\n" + parseWarnings.slice(0, 20).join("\n");
            alert(noMatch);
            runLog.push("");
            runLog.push("RESULT: No references detected.");
            runLog.push("Parsing warnings:");
            appendArrayToLog(runLog, parseWarnings);
            return;
        }

        var preview = buildPreview(candidates, mapWarnings, parseWarnings, stories.length, selectedFrames.length);
        var proceed = confirm(preview + "\n\nCreate the hyperlinks now?", true, "FeelFirst IndexLink -- Preview");
        if (!proceed) {
            runLog.push("Run cancelled at hyperlink-creation confirmation. Candidate references were analysed but no hyperlinks were created.");
            runLog.push("ANALYSED REFERENCES (NOT EXECUTED)");
            // Log only the references in the selected batch. Deferred references
            // are counted in the summary and will be detailed when their batch runs.
            for (var cancelledIndex = 0; cancelledIndex < candidates.length; cancelledIndex++) {
                appendCandidateToLog(runLog, cancelledIndex + 1, candidates[cancelledIndex]);
            }
            return;
        }

        var created = 0;
        var skipped = 0;
        var errors = [];
        var hyperlinkNames = buildExistingNameMap(sourceDoc.hyperlinks);
        var destinationNames = buildExistingNameMap(sourceDoc.hyperlinkPageDestinations);
        var existingSourceMap = buildExistingSourceMap(sourceDoc);
        var stoppedByUser = false;

        app.doScript(function () {
            var progress = createProgressWindow(candidates.length);
            var i;
            try {
            for (i = 0; i < candidates.length; i++) {
                if (progress && (i === 0 || (i + 1) % 10 === 0 || i === candidates.length - 1)) {
                    updateProgressWindow(progress, i + 1, candidates.length);
                }
                if (progress && progress._cancelled) {
                    stoppedByUser = true;
                    break;
                }
                var item = candidates[i];
                if (!item.page) {
                    skipped++;
                    item.outcome = item.status;
                    item.details = item.status === "Ambiguous label" ? "Page label matched more than one page." : "No matching page label was found.";
                    continue;
                }
                try {
                    var sourceText = item.paragraph.characters.itemByRange(item.start, item.end - 1);
                    if (!sourceText || !sourceText.isValid) {
                        errors.push("Could not access source text: " + item.visibleText);
                        item.outcome = "Source text inaccessible";
                        item.details = "InDesign could not resolve the selected characters in the index paragraph.";
                        continue;
                    }
                    var sourceKey = safeSpecifier(sourceText);
                    if (sourceKey && existingSourceMap[sourceKey]) {
                        skipped++;
                        item.outcome = "Already linked";
                        item.details = "A hyperlink source already exists for this text.";
                        continue;
                    }

                    // Always create a fresh destination for each hyperlink.
                    // InDesign 2026 exposes destination.hidden as read-only and
                    // creates private destinations in some cases. A private
                    // destination is valid for one hyperlink only, so never
                    // cache or share destinations between hyperlinks.
                    var destination;
                    if (item.doc.id === sourceDoc.id) {
                        destination = createUniquePageDestination(sourceDoc, item.page, destinationNames, i + 1);
                    } else {
                        destination = createUniqueExternalPageDestination(sourceDoc, item.page, item.label, hyperlinkNames);
                    }

                    var linkSource = sourceDoc.hyperlinkTextSources.add(sourceText);
                    if (sourceKey) existingSourceMap[sourceKey] = true;
                    var linkName = uniqueName("FFIL_" + safeName(item.visibleText) + "_" + (i + 1), hyperlinkNames);
                    sourceDoc.hyperlinks.add(linkSource, destination, { name: linkName });
                    created++;
                    item.outcome = "Created";
                    item.details = "Hyperlink created successfully.";
                } catch (linkError) {
                    errors.push(item.visibleText + " ==> " + item.label + ": " + linkError.message);
                    item.outcome = "Error";
                    item.details = linkError.message;
                }
            }
            } finally {
                closeProgressWindow(progress);
            }
        }, ScriptLanguage.JAVASCRIPT, undefined, UndoModes.ENTIRE_SCRIPT, "FeelFirst IndexLink -- Create Hyperlinks");

        var notCreated = [];
        for (i = 0; i < candidates.length; i++) {
            if (candidates[i].outcome !== "Created") notCreated.push(candidates[i]);
        }

        runLog.push("");
        runLog.push("RESULT SUMMARY");
        runLog.push("Stories processed: " + stories.length);
        runLog.push("Selected frames: " + selectedFrames.length);
        runLog.push("References detected in full selection: " + (typeof allCandidates !== "undefined" ? allCandidates.length : candidates.length));
        runLog.push("References processed in this batch: " + candidates.length);
        runLog.push("Hyperlinks created: " + created);
        runLog.push("Not newly linked: " + notCreated.length);
        runLog.push("Errors: " + errors.length);
        runLog.push("Stopped by user: " + (stoppedByUser ? "Yes" : "No"));
        runLog.push("");
        runLog.push("REFERENCE-BY-REFERENCE DETAIL");
        runLog.push("================================================================");
        // Deferred references are not repeated in this log. Their total is
        // recorded above; each will be logged when its own batch is processed.
        for (i = 0; i < candidates.length; i++) {
            appendCandidateToLog(runLog, i + 1, candidates[i]);
        }
        runLog.push("");
        runLog.push("DOCUMENT / BOOK WARNINGS");
        appendArrayToLog(runLog, mapWarnings);
        runLog.push("");
        runLog.push("PARSING WARNINGS");
        appendArrayToLog(runLog, parseWarnings);
        runLog.push("");
        runLog.push("HYPERLINK ERRORS");
        appendArrayToLog(runLog, errors);

        var report = "FeelFirst IndexLink v0.4.4 -- Results\n\n" +
            "Stories processed: " + stories.length + "\n" +
            "References processed in this batch: " + candidates.length + "\n" +
            "Hyperlinks created: " + created + "\n" +
            "Not newly linked: " + notCreated.length + "\n" +
            "Errors: " + errors.length + "\n" +
            "Stopped by user: " + (stoppedByUser ? "Yes" : "No") + "\n" +
            "Deferred references (count only; not individually logged): " + (typeof allCandidates !== "undefined" ? (allCandidates.length - candidates.length) : 0) + "\n\n" +
            "A detailed log has been saved here:\n" + logFile.fsName;
        if (notCreated.length) {
            report += "\n\nReferences not newly linked (first 25):\n";
            for (i = 0; i < notCreated.length && i < 25; i++) {
                report += (i + 1) + ". [" + notCreated[i].outcome + "] " + notCreated[i].visibleText +
                    " ==> " + notCreated[i].label + " | " + notCreated[i].paragraphText + "\n";
            }
            if (notCreated.length > 25) report += "... See the log for the remaining " + (notCreated.length - 25) + " entries.";
        }
        alert(report);

    } catch (fatalError) {
        runLog.push("FATAL ERROR: " + fatalError.message + (fatalError.line ? " (line " + fatalError.line + ")" : ""));
        alert("FeelFirst IndexLink encountered an error:\n" + fatalError.message + (fatalError.line ? "\nLine: " + fatalError.line : ""));
    } finally {
        var od;
        for (od = openedDocs.length - 1; od >= 0; od--) {
            try { if (openedDocs[od].isValid) openedDocs[od].close(SaveOptions.NO); } catch (closeError) {}
        }
    }
    } finally {
        runLog.push("");
        runLog.push("Finished: " + new Date().toString());
        writeRunLog(logFile, runLog);
    }

    // ------------------------------------------------------------------
    // Run logging
    // ------------------------------------------------------------------

    function createLogFile(doc) {
        var folder = null;
        try { folder = doc.fullName.parent; } catch (e1) {}
        if (!folder || !folder.exists) {
            try { folder = Folder.desktop; } catch (e2) {}
        }
        var now = new Date();
        var stamp = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + "_" +
            pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
        var base = "FeelFirst_IndexLink_" + stamp;
        var f = new File(folder.fsName + "/" + base + ".log");
        var n = 2;
        while (f.exists) { f = new File(folder.fsName + "/" + base + "_" + n + ".log"); n++; }
        return f;
    }

    function pad2(n) { return n < 10 ? "0" + n : String(n); }

    function safeDocumentName(doc) {
        try { return doc.name; } catch (e) { return "(unknown document)"; }
    }

    function getParagraphLocation(paragraph) {
        try {
            var frames = paragraph.parentTextFrames;
            if (frames && frames.length) {
                var frame = frames[0];
                var pageName = "unknown page";
                try { if (frame.parentPage && frame.parentPage.isValid) pageName = frame.parentPage.name; } catch (e1) {}
                return "Frame '" + frame.name + "', page " + pageName;
            }
        } catch (e2) {}
        return "Location unavailable";
    }

    function appendArrayToLog(lines, arr) {
        var i;
        if (!arr || arr.length === 0) { lines.push("(none)"); return; }
        for (i = 0; i < arr.length; i++) lines.push("- " + String(arr[i]));
    }

    function appendCandidateToLog(lines, number, item) {
        lines.push("Reference " + number + " -- " + (item.outcome || item.status));
        lines.push("  Visible reference: " + item.visibleText);
        lines.push("  Resolved page label: " + item.label);
        lines.push("  Match status: " + item.status);
        lines.push("  Outcome: " + (item.outcome || "Not processed"));
        lines.push("  Index location: story " + item.storyIndex + ", paragraph " + item.paragraphIndex + ", " + item.sourceLocation);
        lines.push("  Index page sequence: " + (item.indexPageOffset >= 0 ? item.indexPageOffset + 1 : "unavailable") + " (label " + item.indexPageLabel + ")");
        lines.push("  Index entry: " + item.paragraphText);
        if (item.doc) lines.push("  Target document: " + item.doc.name);
        if (item.page) lines.push("  Target page: " + item.page.name);
        if (item.details) lines.push("  Details: " + item.details);
        lines.push("");
    }

    function writeRunLog(file, lines) {
        try {
            file.encoding = "UTF-8";
            if (file.open("w")) {
                file.write("\uFEFF" + lines.join("\r\n"));
                file.close();
            } else {
                alert("IndexLink could not write its log file: " + file.fsName + "\n" + file.error);
            }
        } catch (e) {
            try { if (file.opened) file.close(); } catch (closeError) {}
            alert("IndexLink could not write its log file: " + e.message);
        }
    }

    // ------------------------------------------------------------------
    // Selection and UI
    // ------------------------------------------------------------------

    function chooseBatch(items) {
        var pages = [], byOffset = {}, i, item, key;
        for (i = 0; i < items.length; i++) {
            item = items[i];
            if (item.indexPageOffset < 0) continue;
            key = String(item.indexPageOffset);
            if (!byOffset[key]) {
                byOffset[key] = { offset: item.indexPageOffset, label: item.indexPageLabel, count: 0 };
                pages.push(byOffset[key]);
            }
            byOffset[key].count++;
        }
        pages.sort(function (a, b) { return a.offset - b.offset; });
        if (pages.length === 0) {
            alert("IndexLink could not determine which document pages contain the selected index text. It cannot safely apply page batching to this selection.");
            return null;
        }

        var w = new Window("dialog", "FeelFirst IndexLink v0.4.4 -- Page Batching");
        w.orientation = "column";
        w.alignChildren = "fill";
        w.add("statictext", undefined, "The selected index contains references on " + pages.length + " page(s).");
        w.add("statictext", undefined, "Choose how many index pages to process in this run:");
        var allRadio = w.add("radiobutton", undefined, "Process the entire selected index");
        var batchRadio = w.add("radiobutton", undefined, "Process a batch of pages");
        batchRadio.value = true;
        var controls = w.add("group");
        controls.orientation = "row";
        controls.alignChildren = "center";
        controls.add("statictext", undefined, "Start at:");
        var labels = [];
        for (i = 0; i < pages.length; i++) labels.push("Page " + (pages[i].offset + 1) + " (label " + pages[i].label + ", " + pages[i].count + " refs)");
        var startList = controls.add("dropdownlist", undefined, labels);
        startList.selection = 0;
        controls.add("statictext", undefined, "Number of pages:");
        var sizes = controls.add("dropdownlist", undefined, ["1", "2", "3", "5", "10"]);
        sizes.selection = 0;
        var note = w.add("statictext", undefined, "Page numbers refer to the physical position in the index document. Run the script again to process the next batch.", { multiline: true });
        note.preferredSize.height = 34;
        function syncControls() { controls.enabled = batchRadio.value; }
        allRadio.onClick = syncControls;
        batchRadio.onClick = syncControls;
        syncControls();
        var buttons = w.add("group");
        buttons.alignment = "right";
        buttons.add("button", undefined, "Cancel", { name: "cancel" });
        buttons.add("button", undefined, "Continue", { name: "ok" });
        if (w.show() !== 1) return null;
        var startIndex = batchRadio.value ? startList.selection.index : 0;
        var count = batchRadio.value ? parseInt(sizes.selection.text, 10) : pages.length;
        var selectedPages = [];
        for (i = startIndex; i < pages.length && i < startIndex + count; i++) selectedPages.push(pages[i]);
        return {
            availablePages: pages,
            selectedPages: selectedPages,
            startOffset: selectedPages[0].offset,
            endOffset: selectedPages[selectedPages.length - 1].offset,
            description: batchRadio.value ? ("Pages " + (selectedPages[0].offset + 1) + "-" + (selectedPages[selectedPages.length - 1].offset + 1) + " (" + selectedPages.length + " index page(s))") : "Entire selected index"
        };
    }

    function isCandidateInBatch(item, batch) {
        var i;
        for (i = 0; i < batch.selectedPages.length; i++) {
            if (item.indexPageOffset === batch.selectedPages[i].offset) return true;
        }
        return false;
    }

    function filterCandidatesForBatch(items, batch) {
        var result = [], i;
        for (i = 0; i < items.length; i++) if (isCandidateInBatch(items[i], batch)) result.push(items[i]);
        return result;
    }

    function getParagraphPage(paragraph) {
        try {
            var frames = paragraph.parentTextFrames;
            if (frames && frames.length && frames[0].parentPage && frames[0].parentPage.isValid) return frames[0].parentPage;
        } catch (e) {}
        return null;
    }

    function getParagraphPageOffset(paragraph) {
        try { var pg = getParagraphPage(paragraph); return pg ? pg.documentOffset : -1; } catch (e) { return -1; }
    }

    function getParagraphPageLabel(paragraph) {
        try { var pg = getParagraphPage(paragraph); return pg ? String(pg.name) : "unavailable"; } catch (e) { return "unavailable"; }
    }

    function createProgressWindow(total) {
        try {
            var w = new Window("palette", "FeelFirst IndexLink v0.4.4 -- Working");
            w.orientation = "column";
            w.alignChildren = "fill";
            var t = w.add("statictext", undefined, "Preparing hyperlinks...");
            t.preferredSize.width = 320;
            var b = w.add("progressbar", undefined, 0, total);
            b.preferredSize.width = 320;
            var stopButton = w.add("button", undefined, "Stop after current check");
            w._status = t;
            w._bar = b;
            w._cancelled = false;
            stopButton.onClick = function () {
                w._cancelled = true;
                t.text = "Stopping after the current reference...";
                w.update();
            };
            w.show();
            w.update();
            return w;
        } catch (e) { return null; }
    }

    function updateProgressWindow(w, current, total) {
        try {
            w._status.text = "Creating hyperlink " + current + " of " + total + "...";
            w._bar.value = current;
            w.update();
        } catch (e) {}
    }

    function closeProgressWindow(w) {
        try { if (w && w.visible) w.close(); } catch (e) {}
    }

    function safeSpecifier(obj) {
        try { return obj.toSpecifier(); } catch (e) { return null; }
    }

    function buildExistingSourceMap(doc) {
        var map = {}, i, src, key;
        for (i = 0; i < doc.hyperlinkTextSources.length; i++) {
            src = doc.hyperlinkTextSources[i];
            try {
                if (src.sourceText && src.sourceText.isValid) {
                    key = safeSpecifier(src.sourceText);
                    if (key) map[key] = true;
                }
            } catch (e) {}
        }
        return map;
    }

    function getSelectedTextFrames() {
        var result = [];
        var sel = app.selection;
        var i, item;
        for (i = 0; i < sel.length; i++) {
            item = sel[i];
            try {
                if (item.constructor.name === "TextFrame" && item.isValid) {
                    result.push(item);
                } else if (item.textFrames && item.textFrames.length) {
                    var j;
                    for (j = 0; j < item.textFrames.length; j++) result.push(item.textFrames[j]);
                }
            } catch (e) {}
        }
        var unique = [], seen = {};
        for (i = 0; i < result.length; i++) {
            var key = String(result[i].id);
            if (!seen[key]) { seen[key] = true; unique.push(result[i]); }
        }
        return unique;
    }

    function getUniqueStories(frames) {
        var result = [], seen = {}, i, story;
        for (i = 0; i < frames.length; i++) {
            try {
                story = frames[i].parentStory;
                if (story && story.isValid && !seen[String(story.id)]) {
                    seen[String(story.id)] = true;
                    result.push(story);
                }
            } catch (e) {}
        }
        return result;
    }

    function chooseMode(storyCount, frameCount) {
        var w = new Window("dialog", "FeelFirst IndexLink v0.4.4 -- Processing Options");
        w.orientation = "column";
        w.alignChildren = "fill";
        w.add("statictext", undefined, "Selection: " + frameCount + " frame(s), " + storyCount + " distinct text story/stories.");
        w.add("statictext", undefined, "Text scope:");
        var selectedOnly = w.add("radiobutton", undefined, "Process selected frame story/stories (including all threaded frames)");
        var wholeDoc = w.add("radiobutton", undefined, "Process ALL text stories in the active document");
        selectedOnly.value = true;
        w.add("statictext", undefined, "Use the second option if this is a dedicated Index.indd file with independent frames/columns.", { multiline: true });
        w.add("statictext", undefined, "Resolve page references against:");
        var a = w.add("radiobutton", undefined, "Active document only");
        var b = w.add("radiobutton", undefined, "An InDesign Book (index may be in a separate document)");
        a.value = true;
        var buttons = w.add("group");
        buttons.alignment = "right";
        buttons.add("button", undefined, "Cancel", { name: "cancel" });
        buttons.add("button", undefined, "Continue", { name: "ok" });
        if (w.show() !== 1) return null;
        return { allStories: wholeDoc.value, target: b.value ? "book" : "single" };
    }

    function getUniqueStoriesFromDocument(doc) {
        var frames = [];
        var i;
        try {
            for (i = 0; i < doc.textFrames.length; i++) frames.push(doc.textFrames[i]);
        } catch (e) {}
        return getUniqueStories(frames);
    }

    function chooseBook() {
        if (app.books.length === 0) {
            alert("No InDesign Book is currently open. Open the .indb file in InDesign and run the script again.");
            return null;
        }
        var w = new Window("dialog", "FeelFirst IndexLink -- Choose Book");
        w.orientation = "column";
        w.alignChildren = "fill";
        w.add("statictext", undefined, "Select the Book whose pagination should be used:");
        var names = [], i;
        for (i = 0; i < app.books.length; i++) names.push(app.books[i].name);
        var list = w.add("dropdownlist", undefined, names);
        list.selection = 0;
        var buttons = w.add("group");
        buttons.alignment = "right";
        buttons.add("button", undefined, "Cancel", { name: "cancel" });
        buttons.add("button", undefined, "Use Book", { name: "ok" });
        if (w.show() !== 1 || !list.selection) return null;
        return app.books[list.selection.index];
    }

    // ------------------------------------------------------------------
    // Page map
    // ------------------------------------------------------------------

    function addDocumentPagesToMap(doc, map, warnings) {
        var i;
        for (i = 0; i < doc.pages.length; i++) {
            var pg = doc.pages[i];
            addPageToMap(map, pg.name, doc, pg, warnings);
        }
    }

    function buildBookPageMap(bookObj, indexDoc, map, opened, warnings) {
        var contents = bookObj.bookContents;
        var i;
        for (i = 0; i < contents.length; i++) {
            var bc = contents[i];
            var file;
            try { file = bc.fullName; } catch (e1) { file = null; }
            if (!file || !file.exists) {
                warnings.push("Book document unavailable: " + bc.name);
                continue;
            }
            var targetDoc = findOpenDocument(file);
            if (!targetDoc) {
                try {
                    targetDoc = app.open(file, false);
                    opened.push(targetDoc);
                } catch (openError) {
                    warnings.push("Could not open Book document " + bc.name + ": " + openError.message);
                    continue;
                }
            }
            addDocumentPagesToMap(targetDoc, map, warnings);
        }
    }

    function findOpenDocument(file) {
        var i;
        for (i = 0; i < app.documents.length; i++) {
            try { if (app.documents[i].fullName.fsName === file.fsName) return app.documents[i]; } catch (e) {}
        }
        return null;
    }

    function addPageToMap(map, label, doc, page, warnings) {
        var key = normalizeLabel(label);
        if (!key) return;
        if (!map[key]) map[key] = [];
        map[key].push({ doc: doc, page: page, label: String(label) });
    }

    // ------------------------------------------------------------------
    // Index parsing
    // ------------------------------------------------------------------

    function parseParagraph(paragraph, paraText, map, out, warnings, storyIndex, paragraphIndex) {
        var body = paraText.replace(/[\r\n]+$/, "");
        if (!body) return;
        var re = /(^|[\t,;])\s*((?:\d+|[ivxlcdm]+))(?:\s*([\u2013\u2014-])\s*((?:\d+|[ivxlcdm]+)))?(?=\s*(?:[,;]|$))/gi;
        var m;
        while ((m = re.exec(body)) !== null) {
            var token = m[2];
            var tokenStart = m.index + m[1].length;
            tokenStart += leadingWhitespaceLength(body.substring(tokenStart));
            var tokenEnd = tokenStart + token.length;
            addCandidate(paragraph, tokenStart, tokenEnd, token, token, map, out, warnings, storyIndex, paragraphIndex, body);

            if (m[4]) {
                var endToken = m[4];
                var endRelative = body.indexOf(endToken, tokenEnd);
                if (endRelative >= 0) {
                    var expanded = expandAbbreviatedRange(token, endToken);
                    addCandidate(paragraph, endRelative, endRelative + endToken.length, endToken, expanded, map, out, warnings, storyIndex, paragraphIndex, body);
                }
            }
        }
    }

    function leadingWhitespaceLength(s) {
        var m = s.match(/^\s*/);
        return m ? m[0].length : 0;
    }

    function addCandidate(paragraph, start, end, visible, resolvedLabel, map, out, warnings, storyIndex, paragraphIndex, paragraphText) {
        var key = normalizeLabel(resolvedLabel);
        var matches = map[key] || [];
        var candidate = {
            paragraph: paragraph,
            start: start,
            end: end,
            visibleText: visible,
            label: resolvedLabel,
            page: null,
            doc: null,
            status: "Unmatched",
            outcome: "Not processed",
            details: "",
            storyIndex: storyIndex,
            paragraphIndex: paragraphIndex,
            paragraphText: paragraphText,
            sourceLocation: getParagraphLocation(paragraph),
            indexPageOffset: getParagraphPageOffset(paragraph),
            indexPageLabel: getParagraphPageLabel(paragraph)
        };
        if (matches.length === 1) {
            candidate.page = matches[0].page;
            candidate.doc = matches[0].doc;
            candidate.status = "Match";
        } else if (matches.length > 1) {
            candidate.status = "Ambiguous label";
            warnings.push("Page label '" + resolvedLabel + "' occurs more than once; not linked.");
        } else {
            warnings.push("No page found for reference '" + visible + "' (resolved as '" + resolvedLabel + "').");
        }
        out.push(candidate);
    }

    function expandAbbreviatedRange(start, end) {
        if (/^\d+$/.test(start) && /^\d+$/.test(end) && end.length < start.length) {
            var prefix = start.substring(0, start.length - end.length);
            var expanded = prefix + end;
            if (parseInt(expanded, 10) < parseInt(start, 10)) {
                expanded = String(parseInt(expanded, 10) + Math.pow(10, end.length));
            }
            return expanded;
        }
        return end;
    }

    function normalizeLabel(label) {
        return String(label).replace(/^\s+|\s+$/g, "").toLowerCase();
    }

    // ------------------------------------------------------------------
    // Hyperlink creation
    // ------------------------------------------------------------------

    // Destination strategy for v0.4.4:
    // Never share a destination between hyperlinks. InDesign 2026 exposes
    // destination.hidden as read-only, and some page-destination objects are
    // private/hidden. A private destination may be used by only one hyperlink.
    // Creating one destination per hyperlink avoids both the original
    // "hidden destination already in use" error and the v0.4.1 false rejection.

    function createUniquePageDestination(doc, page, usedNames, sequence) {
        // InDesign otherwise derives a destination name from the page label.
        // That can collide with a destination already in the document (for
        // example, when the same page is targeted by another index entry).
        // Set both name and nameManually at creation time so the page label is
        // not used as the object's name.
        var base = "FFIL_DEST_" + safeName(page.name) + "_" + sequence;
        var destinationName = uniqueName(base, usedNames);
        var dest = doc.hyperlinkPageDestinations.add(page, {
            name: destinationName,
            nameManually: true
        });
        if (!dest || !dest.isValid) {
            throw new Error("InDesign did not create a valid page destination.");
        }
        return dest;
    }

    function createUniqueExternalPageDestination(doc, page) {
        // External destination names are read-only in the InDesign DOM. Let
        // InDesign assign their names; the hyperlinks themselves are named
        // uniquely using the existing-name lookup below.
        var dest = doc.hyperlinkExternalPageDestinations.add(page);
        if (!dest || !dest.isValid) {
            throw new Error("InDesign did not create a valid external page destination.");
        }
        return dest;
    }

    function buildExistingNameMap(collection) {
        var used = {}, i, obj, objectName;
        try {
            for (i = 0; i < collection.length; i++) {
                obj = collection[i];
                try {
                    objectName = String(obj.name);
                    if (objectName && objectName !== "undefined") used[objectName] = true;
                } catch (nameError) {}
            }
        } catch (collectionError) {}
        return used;
    }

    function hasExistingHyperlink(doc, textObj) {
        var i;
        for (i = 0; i < doc.hyperlinkTextSources.length; i++) {
            var src = doc.hyperlinkTextSources[i];
            try {
                if (src.sourceText.isValid && src.sourceText.toSpecifier() === textObj.toSpecifier()) return true;
            } catch (e) {}
        }
        return false;
    }

    function uniqueName(base, used) {
        var name = base, n = 2;
        while (used[name]) { name = base + "_" + n; n++; }
        used[name] = true;
        return name;
    }

    function safeName(s) {
        return String(s).replace(/[^A-Za-z0-9_-]+/g, "_").substring(0, 40);
    }

    // ------------------------------------------------------------------
    // Preview
    // ------------------------------------------------------------------

    function buildPreview(items, mapWarnings, parseWarnings, storyCount, frameCount) {
        var matched = 0, unmatched = 0, ambiguous = 0, i, lines = [];
        for (i = 0; i < items.length; i++) {
            if (items[i].status === "Match") matched++;
            else if (items[i].status === "Ambiguous label") ambiguous++;
            else unmatched++;
            if (lines.length < 20) lines.push(items[i].visibleText + "  ==>  " + items[i].label + "  [" + items[i].status + "]");
        }
        var result = "Selected frames: " + frameCount + "\n" +
            "Distinct stories to process: " + storyCount + "\n" +
            "References detected: " + items.length + "\n" +
            "Ready to link: " + matched + "\n" +
            "Unmatched: " + unmatched + "\n" +
            "Ambiguous: " + ambiguous + "\n\n" +
            "Preview (first " + lines.length + "): \n" + lines.join("\n");
        if (items.length > lines.length) result += "\n... and " + (items.length - lines.length) + " more.";
        if (mapWarnings.length) result += "\n\nBook warnings: " + mapWarnings.length;
        if (parseWarnings.length) result += "\nParsing warnings: " + parseWarnings.length;
        return result;
    }

})();
