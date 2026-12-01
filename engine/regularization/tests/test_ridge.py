import numpy as np
from sklearn.linear_model import Ridge as SkRidge

from engine.regularization.synthetic import make_correlated_regression
from engine.regularization.ridge import fit_ridge


def test_matches_sklearn_ridge_at_several_alphas():
    X, y, _ = make_correlated_regression(n_samples=100, n_features=5, correlation=0.3, noise=0.5, seed=0)
    for alpha in (0.01, 1.0, 50.0):
        ours = fit_ridge(X, y, alpha)
        sk = SkRidge(alpha=alpha).fit(X, y)
        np.testing.assert_allclose(ours.coef, sk.coef_, atol=1e-6)
        assert abs(ours.intercept - sk.intercept_) < 1e-6


def test_alpha_zero_matches_ordinary_least_squares():
    X, y, _ = make_correlated_regression(n_samples=100, n_features=4, correlation=0.0, noise=0.3, seed=1)
    ours = fit_ridge(X, y, alpha=0.0)
    sk = SkRidge(alpha=0.0).fit(X, y)
    np.testing.assert_allclose(ours.coef, sk.coef_, atol=1e-6)


def test_stable_under_near_singular_correlation():
    X, y, _ = make_correlated_regression(n_samples=50, n_features=8, correlation=0.999, noise=0.2, seed=2)
    ours = fit_ridge(X, y, alpha=1.0)
    assert np.all(np.isfinite(ours.coef))
    assert np.isfinite(ours.intercept)
