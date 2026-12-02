# Emergent Time and Quantum Correlations: finite-clock readout

**Research revision note.** Companion to Christopher Woodyard’s
[archived manuscript](https://doi.org/10.5281/zenodo.18295394). The original
record is unchanged. This is an exact two-qubit calculation with synthetic
numerical checks, not an experiment or a new physical time law.

## What changes in the interpretation?

The manuscript’s displayed line element in §III.D, with $\theta=2\alpha$, is
the round metric $(d\theta^2+\sin^2\theta\,d\beta^2)/4$. Its Gaussian curvature
is 4 and its scalar curvature is 8. The same metric holds on the two-parameter
GHZ family when a relative phase is included; a real, one-parameter GHZ slice
alone does not define a two-dimensional curvature. Neither a sign reversal
nor inverse-size scaling follows. Changing how a clock reports its result
can nevertheless change the phase information accessible to the observer.

## A stationary preparation with an imperfect clock report

Let the clock $C$ and system $S$ have the same gap $\Delta>0$ and no interaction.
Take $H=\Delta(|1\rangle\langle1|_C+|1\rangle\langle1|_S)$, with the local terms
acting on their own factors. Prepare
$|\Psi\rangle=\cos\alpha|01\rangle+\sin\alpha|10\rangle$ ($C$ first,
$0\leq\alpha\leq\pi/2$). Both components have total energy $\Delta$.
This family and the paper’s $\{|00\rangle,|11\rangle\}$ family are related by
a fixed local basis flip on $S$, so their pure-state metrics agree.

Take $\phi_j=\phi+j\pi/2$ for $j=0,1,2,3$. The ideal clock effects are
$E_j=|u_j\rangle\langle u_j|/2$, where
$|u_j\rangle=(|0\rangle+e^{-i\phi_j}|1\rangle)/\sqrt{2}$.
They sum to the identity. Each outcome has probability $1/4$ and
the conditional system ket is $\sin\alpha\,e^{i\phi_j}|0\rangle+\cos\alpha|1\rangle$.

Model a reporting error by replacing the effect for label $j$ with
$\widetilde E_j=\sum_{k=0}^{3}w_k E_{(j+k)\bmod 4}$, with $w_k\geq0$ and
$\sum_k w_k=1$. These weights are the posterior offset probabilities because
the ideal labels are uniform and the reporting channel is circulant.
The reported label remains uniform. Let $z=w_0-w_2+i(w_1-w_3)$.
The conditional populations stay $(\sin^2\alpha,\cos^2\alpha)$; the upper
off-diagonal entry is now $\sin\alpha\cos\alpha\,e^{i\phi_j}z$.
The unconditional system state remains diagonal and the incoming joint
state has not changed.

For the continuous phase origin $\phi$ of the measurement family, the
conditional quantum Fisher information is
$F_\phi=|z|^2\sin^2(2\alpha)$. Indeed, the transverse Bloch vector rotates
at constant length $|z|\sin(2\alpha)$, so its derivative is orthogonal to the
Bloch vector. The pure-state formula gives the same result at pure
endpoints. An equatorial measurement tangent to the nominal conditional
Bloch vector attains this information locally: the outcome probabilities
are both $1/2$ there, with opposite slopes of magnitude
$|z|\sin(2\alpha)/2$. This differentiates a continuous phase, not the discrete
label. If the phase is calibrated as $\phi=\Delta t/\hbar$, this local
conditional information for $t$ is $(\Delta/\hbar)^2F_\phi$; it does not include
uncertainty in the clock calibration.

| Offset law                         | $F_\phi$ relative to the ideal phase-information factor |
| ---------------------------------- | ------------------------------------------------------: |
| No shift                           |                                                       1 |
| Equal probability of offset 0 or 1 |                                                     1/2 |
| Equal probability of offset 0 or 2 |                                                       0 |
| Uniform over all four offsets      |                                                       0 |
| Fixed offset 1                     |                             1 (phase biased by $\pi/2$) |

## What can and cannot tell the mechanisms apart?

Compare two mechanisms. In A the incoming state is unchanged, the clock
reports noisy labels, and the raw labels are unavailable. In B reporting
is ideal, but before readout a random system phase multiplies the
$|10\rangle\langle01|$ coherence by $z$. Such a channel is realized by
applying $\operatorname{diag}(e^{ik\pi/2},1)$ on $S$ with probability $w_k$.
The label probabilities and every conditional density-matrix entry agree.
Thus the entire classical-label and quantum-system state agrees, not just
one fringe visibility. Even full tomography of those data cannot identify
which mechanism occurred.

On **separate, identically prepared pairs before readout**, a trusted joint
measurement can separate these hypotheses when $z\ne1$ and
$\sin(2\alpha)\ne0$. The exchange observables
$A=(X_C X_S+Y_C Y_S)/2$ and $B=(Y_C X_S-X_C Y_S)/2$
commute with $H$. Their means are $\sin(2\alpha)(1,0)$ in A and
$\sin(2\alpha)(\operatorname{Re}z,\operatorname{Im}z)$ in B.
The joint state difference has eigenvalues
$\pm|1-z|\sin(2\alpha)/2$ on the occupied sector, and zero elsewhere.
Thus the trace distance is $D=|1-z|\sin(2\alpha)/2$. The exchange quadrature
along the difference of the two mean vectors attains the optimal
equal-prior single-pair success probability $(1+D)/2$. With
$\alpha=\pi/4$ and $z=(1+i)/2$, this is about 0.6768, not perfect
classification. The result assumes access to the pair after the candidate
phase channel and before readout, plus a trusted exchange measurement.
Neither requirement follows from measuring the conditional system alone.

**Scope.** This is a control for a calibration confound, not a test of the
manuscript’s proposed curvature-to-rate mechanism. The correction to the
pure-state curvature is distinct from the conditional mixed-state
information calculation. [Giesel and Sathe, arXiv:2611.36434v1](https://arxiv.org/abs/2611.36434v1)
study physical interactions of quantum clocks in relational open systems.
Their interaction dynamics are not modeled by this classical reporting
channel.

## Reproduce the numerical checks

Save the block as `clock-readout.mjs` and run
`node clock-readout.mjs`. It mixes explicit conditional density-matrix
entries across six offset laws, five preparations and four labels; it checks
agreement with the physical phase model, the marginals, local measurement
information via finite differences, and the exchange decision rule.
The two product endpoints are included. It requires no packages or data.

```js
const offsets = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
const laws = {
  ideal: [1, 0, 0, 0],
  adjacent: [0.5, 0.5, 0, 0],
  opposite: [0.5, 0, 0.5, 0],
  uniform: [0.25, 0.25, 0.25, 0.25],
  shifted: [0, 1, 0, 0],
  asymmetric: [0.6, 0.2, 0.15, 0.05],
};
let checked = 0,
  max = 0;
function near(actual, expected, tol = 1e-12) {
  const error = Math.abs(actual - expected);
  if (!Number.isFinite(error) || error > tol) {
    throw new Error(`Expected ${expected}, got ${actual} (tolerance ${tol})`);
  }
  if (tol === 1e-12) max = Math.max(max, error);
}
function ideal(a, phi) {
  const s = Math.sin(a),
    c = Math.cos(a);
  const u = s * Math.cos(phi),
    v = s * Math.sin(phi);
  return [u * u + v * v, c * c, u * c, v * c]; // rho00, rho11, Re rho01, Im rho01
}
function mixed(a, phi, w) {
  return w.reduce(
    (sum, wk, k) => ideal(a, phi + offsets[k]).map((x, i) => sum[i] + wk * x),
    [0, 0, 0, 0],
  );
}
for (const w of Object.values(laws)) {
  const x = w[0] - w[2],
    y = w[1] - w[3];
  for (const a of [0, 0.19, 0.42, Math.PI / 4, Math.PI / 2]) {
    const p = Math.sin(a) * Math.cos(a);
    const incoming = [2 * p, 0],
      dephased = [2 * p * x, 2 * p * y];
    const diff = incoming.map((v, i) => v - dephased[i]);
    const D = Math.hypot(...diff) / 2;
    // The probabilities are those for the two outcomes of the exchange observable.
    if (D > 1e-12) {
      const axis = diff.map((v) => v / (2 * D));
      const positive = (r) => (1 + r[0] * axis[0] + r[1] * axis[1]) / 2;
      near((positive(incoming) + 1 - positive(dephased)) / 2, (1 + D) / 2);
    }
    const marginal = [0, 0, 0, 0];
    for (const phi of offsets) {
      const aBlock = mixed(a, phi, w).map((v) => v / 4);
      const [d0, d1, u, v] = ideal(a, phi);
      const bBlock = [d0, d1, x * u - y * v, y * u + x * v].map((v) => v / 4);
      aBlock.forEach((value, i) => {
        near(value, bBlock[i]);
        marginal[i] += value;
      });
      near(aBlock[0] + aBlock[1], 1 / 4);
      const tangent = [-aBlock[3], aBlock[2]];
      const length = Math.hypot(...tangent);
      if (length > 1e-12) {
        const hit = (angle) => {
          const r = mixed(a, angle, w);
          return 0.5 + (tangent[0] * r[2] + tangent[1] * r[3]) / length;
        };
        near(hit(phi), 0.5);
        const h = 1e-5;
        const derivative = (hit(phi + h) - hit(phi - h)) / (2 * h);
        near(4 * derivative ** 2, 4 * p * p * (x * x + y * y), 1e-8);
      } else {
        near(4 * p * p * (x * x + y * y), 0);
      }
      checked++;
    }
    const [d0, d1] = ideal(a, 0);
    marginal.forEach((v, i) => near(v, [d0, d1, 0, 0][i]));
  }
}
const success = (1 + Math.hypot(0.5, -0.5) / 2) / 2;
console.log(
  `${checked} label/state cases passed; max algebraic residual ${max}; balanced adjacent success ${success.toFixed(10)}.`,
);
```
