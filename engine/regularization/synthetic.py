"""Synthetic regression data generator for the LASSO/Ridge pilot.

Produces data with two properties the downstream solver tasks rely on:

- Exactly half of the true coefficients are exactly zero, so LASSO's
  sparsity-inducing behavior has something real to recover.
- A `correlation` parameter controls how correlated the feature columns
  are, so Ridge's stability under a near-singular X^T X can be exercised.
"""

import numpy as np


def make_correlated_regression(
    n_samples: int,
    n_features: int,
    correlation: float,
    noise: float,
    seed: int = 0,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Generate a synthetic linear-regression dataset.

    Args:
        n_samples: number of rows in X.
        n_features: number of columns in X (and length of true_coef).
        correlation: pairwise correlation between any two columns of X,
            induced via a shared latent factor, before standardization.
        noise: standard deviation of i.i.d. Gaussian noise added to y.
        seed: seed for the random number generator; same seed always
            returns the same arrays.

    Returns:
        (X, y, true_coef) where X has shape (n_samples, n_features),
        y has shape (n_samples,), true_coef has shape (n_features,) with
        exactly n_features // 2 entries equal to 0.0.
    """
    rng = np.random.default_rng(seed)

    common_factor = rng.standard_normal((n_samples, 1))
    individual_factor = rng.standard_normal((n_samples, n_features))
    X = np.sqrt(correlation) * common_factor + np.sqrt(1.0 - correlation) * individual_factor
    X = (X - X.mean(axis=0)) / X.std(axis=0)

    n_zero = n_features // 2
    true_coef = rng.uniform(1.0, 2.0, size=n_features) * rng.choice([-1.0, 1.0], size=n_features)
    true_coef[:n_zero] = 0.0

    y = X @ true_coef + noise * rng.standard_normal(n_samples)

    return X, y, true_coef
