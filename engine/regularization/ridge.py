"""Closed-form Ridge regression solver.

Ridge regression has an analytical solution because its penalty (the
squared L2 norm of the coefficients) is differentiable everywhere,
unlike LASSO's L1 penalty. This module solves the penalized normal
equations directly with `np.linalg.solve` instead of iterating.
"""

from dataclasses import dataclass

import numpy as np


@dataclass
class RegressionFit:
    """Result of fitting a (possibly regularized) linear regression."""

    coef: np.ndarray
    intercept: float


def fit_ridge(X: np.ndarray, y: np.ndarray, alpha: float) -> RegressionFit:
    """Fit Ridge regression via the closed-form penalized normal equations.

    Centers `X` and `y` on their means, solves
    `(Xc^T Xc + alpha * I) @ coef = Xc^T yc` for `coef`, then recovers the
    intercept from the uncentered means. This matches scikit-learn's
    `Ridge` default (`fit_intercept=True`) convention, which fits the
    intercept by centering rather than penalizing it.

    Args:
        X: feature matrix, shape (n_samples, n_features).
        y: target vector, shape (n_samples,).
        alpha: L2 regularization strength (alpha=0.0 reduces to OLS).

    Returns:
        A RegressionFit with `coef` of shape (n_features,) and a scalar
        `intercept`.
    """
    x_mean = X.mean(axis=0)
    y_mean = y.mean()
    Xc = X - x_mean
    yc = y - y_mean

    n_features = X.shape[1]
    lhs = Xc.T @ Xc + alpha * np.eye(n_features)
    rhs = Xc.T @ yc
    coef = np.linalg.solve(lhs, rhs)

    intercept = y_mean - x_mean @ coef

    return RegressionFit(coef=coef, intercept=intercept)
