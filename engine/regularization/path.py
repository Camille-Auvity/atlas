"""Regularization path: fit Ridge or LASSO over a grid of alpha values.

A thin dispatcher around `fit_ridge` and `fit_lasso`. For each alpha it
records the fitted coefficients and the in-sample mean squared error, so
callers can plot how coefficients shrink (and drop to zero, for LASSO) as
regularization strength grows.
"""

from typing import Literal, Sequence

import numpy as np

from engine.regularization.lasso import fit_lasso
from engine.regularization.ridge import fit_ridge


def compute_path(
    X: np.ndarray,
    y: np.ndarray,
    alphas: Sequence[float],
    method: Literal["ridge", "lasso"],
) -> dict:
    """Fit a regularization path over `alphas` using the chosen method.

    Args:
        X: feature matrix, shape (n_samples, n_features).
        y: target vector, shape (n_samples,).
        alphas: regularization strengths to fit, in the order returned.
        method: "ridge" or "lasso".

    Returns:
        A dict with:
            "alphas": the input alphas, as given.
            "coefs": list (one entry per alpha) of coefficient lists.
            "mse": list of in-sample mean squared errors, one per alpha,
                computed as mean((y - X @ coef - intercept) ** 2).

    Raises:
        ValueError: if `method` is not "ridge" or "lasso".
    """
    if method == "ridge":
        fit = fit_ridge
    elif method == "lasso":
        fit = fit_lasso
    else:
        raise ValueError(f"Unknown method {method!r}; expected 'ridge' or 'lasso'.")

    coefs: list[list[float]] = []
    mse: list[float] = []
    for alpha in alphas:
        result = fit(X, y, alpha)
        residual = y - X @ result.coef - result.intercept
        coefs.append(result.coef.tolist())
        mse.append(float(np.mean(residual**2)))

    return {"alphas": alphas, "coefs": coefs, "mse": mse}
