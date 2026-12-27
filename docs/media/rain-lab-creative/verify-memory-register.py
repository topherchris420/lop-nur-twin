"""Verify the two-bit dots rendered in the display image; no network or models."""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).parent
WORDS = (
    "Every mark carries a question into the dark and each answer leaves "
    "a little light for another hand to find then the silence becomes a different room"
).split()
assert len(WORDS) == 27
values = np.zeros((4, 4, 4), dtype=np.uint8)
for index, word in enumerate(WORDS):
    layer, row, column = np.unravel_index(index, (3, 3, 3))
    values[layer, row, column] = (
        2 * (word.lower().count("a") % 2) + word.lower().count("e") % 2
    )
for layer in range(3):
    for row in range(3):
        values[layer, row, 3] = np.bitwise_xor.reduce(values[layer, row, :3])
    values[layer, 3, :] = np.bitwise_xor.reduce(values[layer, :3, :], axis=0)
values[3] = np.bitwise_xor.reduce(values[:3], axis=0)

image = Image.open(ROOT / "the-memory-register.webp").convert("RGB")
assert image.size == (1400, 1400)
observed = np.zeros_like(values)
origins = [(120, 120), (1060, 120), (120, 1060), (1060, 1060)]
for layer, row, column in np.ndindex(4, 4, 4):
    origin_x, origin_y = origins[layer]
    x = origin_x + column * 205 + 100
    y = origin_y + row * 205 + 166
    dots = [
        image.getpixel((int((x + delta) * 0.7), int(y * 0.7)))[1] > 100
        for delta in (-15, 15)
    ]
    observed[layer, row, column] = 2 * dots[0] + dots[1]

assert np.array_equal(values, observed)
reconstructions = 0
for axis in range(3):
    assert (np.bitwise_xor.reduce(observed, axis=axis) == 0).all()
    for erased in range(4):
        recovered = np.bitwise_xor.reduce(np.delete(observed, erased, axis=axis), axis=axis)
        assert np.array_equal(recovered, np.take(observed, erased, axis=axis))
        reconstructions += recovered.size
assert reconstructions == 192
print("64/64 rendered symbols; 48/48 parity lines; 192/192 single-erasure reconstructions.")
