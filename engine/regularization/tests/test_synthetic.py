import numpy as np
from engine.regularization.synthetic import make_correlated_regression


def test_shapes():
    X, y, true_coef = make_correlated_regression(n_samples=200, n_features=10, correlation=0.0, noise=0.0, seed=0)
    assert X.shape == (200, 10)
    assert y.shape == (200,)
    assert true_coef.shape == (10,)


def test_half_of_true_coef_is_exactly_zero():
    _, _, true_coef = make_correlated_regression(n_samples=200, n_features=10, correlation=0.0, noise=0.0, seed=0)
    assert np.sum(true_coef == 0.0) == 5


def test_is_deterministic_given_seed():
    X1, y1, c1 = make_correlated_regression(n_samples=50, n_features=4, correlation=0.5, noise=0.1, seed=42)
    X2, y2, c2 = make_correlated_regression(n_samples=50, n_features=4, correlation=0.5, noise=0.1, seed=42)
    np.testing.assert_array_equal(X1, X2)
    np.testing.assert_array_equal(y1, y2)
    np.testing.assert_array_equal(c1, c2)


def test_zero_noise_fits_exactly():
    X, y, true_coef = make_correlated_regression(n_samples=200, n_features=6, correlation=0.0, noise=0.0, seed=1)
    np.testing.assert_allclose(y, X @ true_coef, atol=1e-10)
