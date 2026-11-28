# Coherence Depth and Spectral Stability

**A finite-window Fourier diagnostic for prime-power fluctuations**

Christopher Woodyard · Vers3Dynamics / R.A.I.N. Lab · Washington, DC  
Revision 2 · 28 November 2026 · Author-review manuscript

**Abstract.** Coherence depth is the norm retained after repeated application of a positive Fourier multiplier. On a finite logarithmic-time grid, the uncentered limit is exactly the normalized magnitude of the sample mean. After centering, the squared retention profile is a finite moment sequence of spectral power over squared multiplier gains. We give a support-sensitive convergence law, a sharp finite-grid conversion from mean-square to pointwise reconstruction residual, and a counterexample to an analogous continuous bound. To connect the diagnostic to arithmetic without conflating prime counts and prime powers, we use the normalized Chebyshev function with the midpoint convention at jumps. Offline computations on two log windows through $10^7$ and matched synthetic tones show what centering and bin leakage change. This diagnostic does not identify individual zeta zeros, supply a prime-counting error bound, or test the Riemann Hypothesis.

**Keywords:** Fourier multipliers, Chebyshev function, logarithmic sampling, prime powers, spectral leakage.

## 1. What the diagnostic measures

Patterns in prime-power fluctuations have a classical spectral description. The narrower question here is what a particular, reproducible filter measures on a finite interval. The earlier manuscript separated finite diagnostics from a proof of the Riemann Hypothesis (RH). This revision preserves that distinction and replaces two further assertions: a continuous pointwise estimate drawn from an L² norm, and a direct approximation of the prime-counting signal that omitted a main term.

The asymptotic value of the profile records only the DC component. Its early values summarize how spectral power is distributed over the filter's gains. The summary is exact on a fixed grid, not a second source of information beyond the power spectrum.

**Status of RH, as of 28 November 2026.** Levent Alpöge released a Lean formalization with Claude on 20 November [3]. The Lean FRO and Mathlib Initiative report that the proved statement matches the classical Mathlib statement and that independent proof checkers accepted the proof export [4]. Rubinstein separately documents checks of classical and Dirichlet GRH formalizations and a compact development [5]. Formal checking and journal refereeing are distinct. The results below do not depend on accepting or assessing those proofs.

## 2. The operator and exact retention law

Fix $N\ge 2$, a window of length $T>0$, and $t_j=t_0+jT/N$, $0\le j<N$. On $\mathbb C^N$ use $\|u\|_N^2=N^{-1}\sum_j|u_j|^2$ and the transform pair

$$
\widehat u_k=\frac1N\sum_{j=0}^{N-1}u_j e^{-2\pi i j k/N},
\qquad
u_j=\sum_{k=0}^{N-1}\widehat u_k e^{2\pi i j k/N}.
$$

Let $\omega_k=2\pi k_{\mathrm{signed}}/T$, with the usual signed DFT indices. Either sign at Nyquist gives the same gain. For damping $\alpha>0$, rolloff $0<b<1$, and scale $\sigma>0$, set

$$
m_k=M(\sigma\omega_k),\qquad
M(z)=\frac{\exp[-\alpha z^2/(1+z^2)]}{1+|z|^b},
\qquad
\widehat{Ru}_k=m_k\widehat u_k .
$$

The scale makes the argument dimensionless. The mask is even and strictly decreasing in $|z|$, with $m_0=1$ and $0<m_k<1$ elsewhere. Define $Pu=\bar u\,\mathbf 1$, with $\bar u=N^{-1}\sum_j u_j$. For $u\ne0$, the **uncentered retention** is $C_n=\|R^nu\|_N/\|u\|_N$. For nonconstant $u$, the **centered retention** is $D_n=\|R^n(u-Pu)\|_N/\|u-Pu\|_N$. The former is undefined for a zero vector; the latter is undefined for a constant vector. Squaring these ratios gives the corresponding power fractions.

**Theorem 1 (retention and rate).** Put $\lambda=M(2\pi\sigma/T)$ and $q_k=|\widehat u_k|^2/\|u\|_N^2$. Then

$$
C_n^2=\sum_k q_k m_k^{2n},\qquad
C_\infty=\frac{|\bar u|}{\|u\|_N},\qquad
\|R^nu-Pu\|_N\le\lambda^n\|u-Pu\|_N .
$$

For nonconstant $u$, $C_n^2=C_\infty^2+(1-C_\infty^2)D_n^2$. Let $m_{\ast}$ be the largest gain with nonzero power off DC and $w_{\ast}$ the centered power fraction on bins with that gain. Then $D_n/m_{\ast}^n\to\sqrt{w_{\ast}}$ and $D_{n+1}/D_n\to m_{\ast}$. The successive ratio of the _squared residual_ $C_n^2-C_\infty^2$ tends to $m_{\ast}^2$.

_Proof._ Parseval gives $\|u\|_N^2=\sum_k|\widehat u_k|^2$. Iterating multiplies bin $k$ by $m_k^n$. Only the DC coefficient survives in the limit; after its removal every remaining gain is at most $\lambda$. Orthogonal decomposition into the mean and centered signal gives the identity relating the two profiles. Factor $m_{\ast}^{2n}$ out of the centered power sum. Terms with smaller gains tend to zero relative to it, leaving $w_{\ast}>0$. The square root gives the centered norm ratios. ∎

For example $u_j=1+\cos(4\pi j/N)$, $N>4$, has no first-bin power. Its centered norm ratio is exactly $M(4\pi\sigma/T)<\lambda$ from the first step. A rate below $\lambda$ is not an implementation fault.

**Proposition 2 (moment structure and information loss).** Group the powers by distinct squared gains $s_\ell=m_k^2$, with group weights $a_\ell=\sum_{k:m_k^2=s_\ell}q_k$. Then $C_n^2=\sum_\ell a_\ell s_\ell^n$, a nonincreasing and log-convex sequence. For a known mask with $L$ distinct gains, the exact values at $n=0,\ldots,L-1$ determine the $L$ group weights but not the phases or the power allocation within a group.

_Proof._ Each $s_\ell\in(0,1]$ gives monotonicity term by term. Cauchy–Schwarz applied to $\sqrt{a_\ell}s_\ell^{(n-1)/2}$ and $\sqrt{a_\ell}s_\ell^{(n+1)/2}$ gives $(C_n^2)^2\le C_{n-1}^2 C_{n+1}^2$. For the exact inverse, the matrix with entries $s_\ell^n$ has a nonzero Vandermonde determinant. None of these identities involves phase. ∎

Exact uniqueness does not guarantee numerically stable inversion when gains are close. For $N>6$, the two signals $1+\cos(2\pi j/N)+\tfrac12\cos(6\pi j/N)$ and $1+\sin(2\pi j/N)-\tfrac12\cos(6\pi j/N)$ have identical power spectra and profiles despite their different shapes.

## 3. Pointwise error on the grid and in the continuum

If $v$ has zero sample mean, $v_j=-\sum_{k\ne j}v_k$. Cauchy–Schwarz implies $|v_j|^2\le(N-1)\sum_{k\ne j}|v_k|^2$; moving the selected term gives $|v_j|\le\sqrt{N-1}\,\|v\|_N$. The conversion constant is sharp: put one value at the selected sample and equal compensating values at all other samples. Apply this to $v=R^nu-Pu$ to obtain

$$
\max_j |(R^nu-Pu)_j|\le \sqrt{N-1}\,\lambda^n\|u-Pu\|_N .
$$

This is a statement about the filter residual on the specified samples, not about sampling error between them or about $\pi(x)-\operatorname{Li}(x)$.

There is no corresponding continuous pointwise estimate using only a normalized L² norm. On the unit circle, let $f_\varepsilon(t)=\max\{1-\operatorname{dist}(t,\mathbb Z)/\varepsilon,0\}$ for $0<\varepsilon<1/2$. Its mean is $\varepsilon$, and its squared L² norm is $2\varepsilon/3$. At the endpoint the residual after subtracting the mean is $1-\varepsilon$; the centered squared norm is $2\varepsilon/3-\varepsilon^2\to0$. This counterexample is continuous, so the obstruction is not only point evaluation on equivalence classes. The earlier Proposition 12 and its dependent error-reduction percentages are withdrawn in this revision.

On periodic L² with period $T$, the Fourier series does give an L² rate bound using the smallest nonzero frequency, just as on the finite grid. On $L^2(\mathbb R)$, the continuous Fourier multiplier instead converges strongly to zero by dominated convergence: every nonzero frequency has gain below one, and the singleton at zero has measure zero. Each finite power still has operator norm one, since gains arbitrarily close to one occur over intervals near zero. A periodic geometric bound is not a uniform contraction rate on the line.

## 4. From prime powers to a finite mode analogy

Let $\Lambda(n)=\log p$ for $n=p^a$, $a\ge1$, and zero otherwise. For $\psi(x)=\sum_{n\le x}\Lambda(n)$, take the midpoint $\psi_0(x)$ of the two one-sided values at a jump. For $x>1$, the classical von Mangoldt formula [1,2] is

$$
\psi_0(x)=x-\lim_{H\to\infty}\sum_{|\Im\rho|\le H}\frac{x^\rho}{\rho}
-\log(2\pi)-\tfrac12\log(1-x^{-2}),
$$

with nontrivial zeros counted with multiplicity and the sum understood in symmetric height order. We sample $u(t)=e^{-t/2}[\psi_0(e^t)-e^t]$. A term of a finite zero sum is proportional to $e^{(\Re\rho-1/2)t}e^{i\Im\rho\,t}$. It has constant modulus when $\Re\rho=1/2$. That fact concerns an individual term, not absolute convergence of the full sum, a uniform bound on the normalized error, or attribution of a DFT bin to a particular zero.

With right-continuous $\psi$, partial summation gives the exact identity

$$
\sum_{p^a\le x}\frac1a = \frac{\psi(x)}{\log x}
+\int_2^x\frac{\psi(y)}{y(\log y)^2}\,dy .
$$

Subtract the contributions with $a\ge2$ to obtain $\pi(x)$. Even the leading term $\psi(y)\sim y$ yields an integral contribution of order $x/(\log x)^2$. Dropping it is not a valid route to a zero expansion for $\pi$ at order $\sqrt{x}$. We use $\psi_0$ directly.

For the synthetic complex mode $v_j=e^{(a+i\gamma)(t_0+j\Delta t)}$, $\Delta t=T/N$, the DFT is a geometric sum:

$$
\widehat v_k=e^{(a+i\gamma)t_0}\frac{1-r_k^N}{N(1-r_k)},
\qquad
r_k=e^{(a+i\gamma)\Delta t-2\pi i k/N},
$$

with the quotient interpreted as one when $r_k=1$. A real sinusoid is a sum of conjugate modes. An undamped grid-aligned tone can concentrate on a single bin or bin pair. An off-grid frequency or changing envelope generally spreads power; the mask acts on all the resulting bins. Thus a retention change can reflect phase, frequency, window choice, or superposition rather than a change in a real part of a zero.

## 5. Offline numerical illustrations

A Sieve of Eratosthenes through $10^7$ gives 664,579 primes and 665,134 prime-power jumps. We accumulate $\log p$ at each $p^a$, with half of a jump at an exactly sampled prime power. Two equal log-length windows, each including its left endpoint but excluding its right, use $N=4096$, $\alpha=0.85$, $b=0.5$ and $\sigma=1$. These settings are fixed for illustration, not fitted for detection. The windows overlap and are not independent samples.

| Window in $x$    | $C_\infty$ |   $C_1$ |   $D_1$ |                $D_4$ |                $D_8$ |
| :--------------- | ---------: | ------: | ------: | -------------------: | -------------------: |
| $10^3$ to $10^6$ |    .059854 | .088760 | .065661 | $7.563\times10^{-4}$ | $1.106\times10^{-5}$ |
| $10^4$ to $10^7$ |    .015628 | .064804 | .062899 | $2.226\times10^{-4}$ | $3.203\times10^{-6}$ |

Both windows have $\lambda\approx0.348339$. Their centered retentions lie below the bound, and their uncentered traces are already close to their respective DC limits after four iterations. This is not a re-estimate of the earlier $\pi-\operatorname{Li}$ table: the observable, jump convention and computed range differ.

![Centered retained norm across iterations and spectral leakage of three synthetic tones.](retention.svg)

_Figure 1. (A) Centered retention on the two prime-power windows, with theoretical upper bound. (B) Synthetic signals at phase zero, with no taper. Positive bin powers are divided by the sum for bins 1–14; bins 1–11 are shown. Growth is the log envelope change over one window. No zeta zeros are fitted._

For the synthetic panel, let $r=j/N$ and $v_j=e^{g(r-1/2)}\cos(2\pi f r+\phi)$, with $f$ in cycles per window and $g$ the total logarithmic growth over it. Retention is invariant under overall nonzero rescaling. The ranges below are over exactly $\phi\in\{0,\pi/4,\pi/2\}$, not confidence intervals.

| Cycles $f$ |       $g=0$ |     $g=0.5$ |       $g=1$ |       $g=2$ |
| ---------: | ----------: | ----------: | ----------: | ----------: |
|          2 |       2.414 | 2.512–2.850 | 2.766–3.798 | 3.421–5.762 |
|      2.375 | 3.108–4.620 | 2.992–4.543 | 2.938–4.551 | 2.978–4.777 |

_Values include the units factor $10^3D_4$ and are rounded._ For the off-grid tone, the growth examples overlap the zero-growth range. Unknown phase alone also changes the measurement. This small panel does not estimate a false-alarm rate or validate a detector of off-critical-line modes.

The offline script checks small-integer values of $\psi_0$, normalization, agreement with iterated inverse DFT, the rate bound, the single second-bin case, and invariance on a matched-power phase example. See [code](reproduce.py), [numerical record](results.json), and [instructions](REPRODUCE.md).

## 6. Conclusion and next test

The paper establishes a retention identity, a DC limit, a support-sensitive rate, an information-loss result, and a quantitative grid bound for the reconstruction residual. None requires RH. Two finite arithmetic windows and a small synthetic panel demonstrate use, not a validated parameter choice or a theorem about prime-counting error.

A useful follow-on would freeze window lengths, tapers and a detection rule, then calibrate against matched-power and closely spaced stationary-tone controls. Record false alarms on stationary controls before reporting sensitivity to synthetic growth. Reserve windows not examined when selecting parameters. Success in that trial would establish performance on the registered calibration, not a result about the locations of zeros.

## Revision and contribution statement

This version preserves the original research question and Fourier multiplier, while supplying replacement proofs and an offline reproduction. It does not modify the earlier manuscript or reproduce its larger-range table. Elena, an OpenAI AI assistant, contributed to the mathematical audit, drafting, and verification code. This is a revision for Christopher Woodyard’s review; it has not been submitted or represented as peer reviewed.

## References

1. B. Riemann, _On the Number of Prime Numbers Less Than a Given Quantity_ (1859). [Original manuscript and translation, Clay Mathematics Institute](https://www.claymath.org/collections/riemanns-1859-manuscript/).
2. H. von Mangoldt, _Zu Riemann’s Abhandlung “Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse”_, J. Reine Angew. Math. **114**, 255–305 (1895). [Original paper, European Digital Mathematics Library](https://eudml.org/doc/148949).
3. L. Alpöge, author note and Lean release (20 November 2026). [Author's note](https://alpo.ge/remark.pdf).
4. Lean FRO and the Mathlib Initiative, _Lean Verification of the Riemann Hypothesis_ (21 November 2026). [Joint verification statement](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/).
5. M. Rubinstein, _Alpöge/Claude proof of the Generalized Riemann Hypothesis_ (November 2026). [Expository notes and independent Lean checks](https://www.math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/).
