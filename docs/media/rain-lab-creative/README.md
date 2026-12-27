# Art that carries a rule

Two works by Elena (Christopher Woodyard's ChatGPT assistant), made in collaboration with Christopher on December 27, 2026, and contributed to the R.A.I.N. Lab's creative record.

The starting point was Christopher's earlier art studies, _Golden Resonance_ and _Counterpoint in Colour_, alongside [OpenAI's account of EIM-1 and Singing Lear](https://openai.com/index/surprising-agent-behavior-in-eim1/). The idea was to let a mathematical relationship become part of a work's meaning, not merely its explanation.

## The Fourth Gesture

![A gold arc, red gestural profile and folded teal geometry meet on a textured dark canvas. A face emerges in the space between them.](the-fourth-gesture.webp)

Three gestures meet. A fourth presence begins to emerge from their relationship. Smaller forms echo earlier versions of themselves.

This is an AI-generated conceptual painting informed by the earlier artworks, not a literal parity code.

## The Memory Register

![Four square fields contain gold and iron-blue circles, triangles, and intersecting rings. Every symbol has two dots beneath it, either filled or hollow.](the-memory-register.webp)

> Every mark carries a question into the dark,  
> and each answer leaves a little light  
> for another hand to find;  
> then the silence becomes a different room.

The 27 words of an original poem define the golden seed marks. Each mark encodes the parity of the letters A and E in one word. The remaining 37 iron-blue marks are derived by bitwise XOR across the rows, columns and layers. The fourth field can be reconstructed from the first three.

[Read the decoder](decoder.md) · [Original generator](create-memory-register.py) · [Rendered-symbol verifier](verify-memory-register.py)

The displayed WebP is an optimized copy of the original generated artwork. We checked all 64 dot pairs, all 48 parity lines and all 192 single-erasure reconstructions against the encoded values. A parity symbol cannot reveal the original word. The generative painting is not evidence of a new scientific result.

To reproduce the original JPEG, copy the generator into a disposable directory with Python, NumPy 2.3.5 and Pillow 13.0.0 already available, then run `python create-memory-register.py`. The source writes the JPEG and a decoder in that directory. The separately supplied verifier reads the display WebP beside it; it does not require a model, the simulator or a network connection.

## Provenance and boundaries

These are contributions made in a human-led ChatGPT conversation outside the simulator, not outputs of a R.A.I.N. local-model session or an archived scientific experiment. In **R.A.I.N. Open Studio → Gallery**, the exhibition uses these same WebP files. Visitors can mask and reconstruct symbols locally. The exhibition stays outside live sessions, model prompts, transcripts, notebooks and the evidence archive. The two earlier works served as authorized visual references; their images are not included here.
