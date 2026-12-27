// Entry for the single-file copy only. Closing unmounts the whole visit.
import { createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import OpenStudio from "../src/bethesda/rain/OpenStudio.tsx";
import { ScriptedCopy } from "../src/bethesda/rain/StudyDesk.tsx";

function Visit() {
  const [open, setOpen] = useState(true);
  return open
    ? createElement(OpenStudio, { close: () => setOpen(false), demonstration: true })
    : createElement(
        "main",
        null,
        createElement("h1", null, "R.A.I.N. Observatory"),
        createElement("p", null, "Visit closed. The local journal has cleared."),
        createElement(
          "button",
          { onClick: () => setOpen(true) },
          "Start another demonstration",
        ),
      );
}
createRoot(document.getElementById("studio")).render(
  createElement(
    ScriptedCopy.Provider,
    { value: __SCRIPTED_COPY__ },
    createElement(Visit),
  ),
);
