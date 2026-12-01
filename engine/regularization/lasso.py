"""Coordinate-descent LASSO solver.

Unlike Ridge, LASSO's L1 penalty is not differentiable at zero, so there
is no closed-form solution. Instead this module minimizes the objective
one coordinate (feature) at a time: holding every other coefficient
fixed, the optimal value for a single coefficient has a simple
closed-form "soft-thresholding" solution, derived from the subgradient
of the L1 penalty. Repeating this feature-by-feature update until the
coefficients stop moving converges to the global optimum, because the
objective is convex.
"""

import numpy as np

from engine.regularization.ridge import RegressionFit


def _soft_threshold(z: float, threshold: float) -> float:
    """Soft-thresholding operator S(z, threshold) = sign(z) * max(|z| - threshold, 0)."""
    return np.sign(z) * max(abs(z) - threshold, 0.0)


def fit_lasso(
    X: np.ndarray,
    y: np.ndarray,
    alpha: float,
    max_iter: int = 1000,
    tol: float = 1e-4,
) -> RegressionFit:
    """Fit LASSO regression via coordinate descent with soft-thresholding.

    Centers `X` and `y` on their means (same convention as `fit_ridge`),
    then repeatedly sweeps through features: for each feature, computes
    the partial residual (the residual as if that feature's coefficient
    were zero), and sets the coefficient to the soft-thresholded
    correlation between the feature and that partial residual, scaled by
    the feature's squared norm. Sweeps stop once the largest coefficient
    change in a full pass drops below `tol`, or after `max_iter` passes.

    scikit-learn's `Lasso` minimizes
    `(1 / (2 * n_samples)) * ||y - Xw||^2 + alpha * ||w||_1`, i.e. the
    squared-error term is averaged over samples. To match that
    convention, the per-feature threshold used here is `alpha *
    n_samples` against the *unaveraged* partial-residual correlation.

    Args:
        X: feature matrix, shape (n_samples, n_features).
        y: target vector, shape (n_samples,).
        alpha: L1 regularization strength (alpha=0.0 reduces to OLS).
        max_iter: maximum number of full coordinate-descent passes.
        tol: convergence threshold on the max coefficient change in a
            full pass.

    Returns:
        A RegressionFit with `coef` of shape (n_features,) and a scalar
        `intercept`.
    """
    x_mean = X.mean(axis=0)
    y_mean = y.mean()
    Xc = X - x_mean
    yc = y - y_mean

    n_samples, n_features = Xc.shape
    threshold = alpha * n_samples

    coef = np.zeros(n_features)
    col_norms_sq = np.sum(Xc**2, axis=0)
    residual = yc.copy()  # coef starts at zero, so residual = yc - Xc @ coef

    for _ in range(max_iter):
        max_change = 0.0
        for j in range(n_features):
            if col_norms_sq[j] == 0.0:
                continue

            # Partial residual: add back feature j's own contribution so
            # `residual` reflects the fit with coef[j] temporarily zeroed.
            residual += Xc[:, j] * coef[j]

            rho_j = Xc[:, j] @ residual
            new_coef_j = _soft_threshold(rho_j, threshold) / col_norms_sq[j]

            max_change = max(max_change, abs(new_coef_j - coef[j]))
            coef[j] = new_coef_j

            # Remove feature j's (updated) contribution again.
            residual -= Xc[:, j] * new_coef_j

        if max_change < tol:
            break

    intercept = y_mean - x_mean @ coef

    return RegressionFit(coef=coef, intercept=intercept)
