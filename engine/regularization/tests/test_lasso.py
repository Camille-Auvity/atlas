import numpy as np
from sklearn.linear_model import Lasso as SkLasso

from engine.regularization.synthetic import make_correlated_regression
from engine.regularization.lasso import fit_lasso


def test_matches_sklearn_lasso_at_several_alphas():
    X, y, _ = make_correlated_regression(n_samples=200, n_features=6, correlation=0.2, noise=0.3, seed=0)
    for alpha in (0.01, 0.5, 5.0):
        ours = fit_lasso(X, y, alpha)
        sk = SkLasso(alpha=alpha, max_iter=10000).fit(X, y)
        np.testing.assert_allclose(ours.coef, sk.coef_, atol=1e-3)
        assert abs(ours.intercept - sk.intercept_) < 1e-3


def test_alpha_zero_matches_ordinary_least_squares():
    X, y, _ = make_correlated_regression(n_samples=200, n_features=4, correlation=0.0, noise=0.2, seed=1)
    ours = fit_lasso(X, y, alpha=0.0)
    sk = SkLasso(alpha=0.0, max_iter=10000).fit(X, y)
    np.testing.assert_allclose(ours.coef, sk.coef_, atol=1e-3)


def test_large_alpha_zeroes_coefficients_like_sklearn():
    X, y, true_coef = make_correlated_regression(n_samples=200, n_features=10, correlation=0.1, noise=0.2, seed=2)
    alpha = 10.0
    ours = fit_lasso(X, y, alpha)
    sk = SkLasso(alpha=alpha, max_iter=10000).fit(X, y)
    np.testing.assert_allclose(ours.coef, sk.coef_, atol=1e-3)
    assert np.array_equal(ours.coef == 0.0, sk.coef_ == 0.0)


def test_stable_when_fewer_samples_than_features():
    X, y, _ = make_correlated_regression(n_samples=5, n_features=20, correlation=0.1, noise=0.2, seed=3)
    ours = fit_lasso(X, y, alpha=1.0)
    assert np.all(np.isfinite(ours.coef))
