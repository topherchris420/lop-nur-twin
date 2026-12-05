"""Replay the bundled notebook's Python cells without a listening Jupyter kernel."""

from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import mkdtemp

import nbformat

source = Path(__file__).with_name("power-analysis.ipynb").resolve()
nb = nbformat.read(source, as_version=4)
nbformat.validate(nb)
namespace = {"__name__": "__main__"}
number = 0
for cell in nb.cells:
    if cell.cell_type != "code":
        continue
    number += 1
    with redirect_stdout(StringIO()) as output:
        exec(  # noqa: S102 - the fixed, bundled notebook is trusted project code
            compile(cell.source, f"{source.name}:cell{number}", "exec"), namespace
        )
    cell.execution_count = number
    cell.outputs = [
        nbformat.v4.new_output("stream", name="stdout", text=output.getvalue())
    ]
target = Path(mkdtemp(prefix="finite-clock-notebook-")) / source.name
nbformat.write(nb, target)
print(target)
