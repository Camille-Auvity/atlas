import numpy as np
import pytest
from engine.regularization.synthetic import make_correlated_regression
from engine.regularization.path import compute_path
from engine.regularization.ridge import fit_ridge

def test_path_shapes_and_values_match_manual_ridge_fits():
    X, y, _ = make_correlated_regression(n_samples=100, n_features=5, correlation=0.2, noise=0.3, seed=0)
    alphas = [0.1, 1.0, 10.0]
    result = compute_path(X, y, alphas, method="ridge")
    assert result["alphas"] == alphas
    assert len(result["coefs"]) == 3
    assert len(result["mse"]) == 3
    for i, alpha in enumerate(alphas):
        expected = fit_ridge(X, y, alpha)
        np.testing.assert_allclose(result["coefs"][i], expected.coef, atol=1e-8)
        expected_mse = float(np.mean((y - X @ expected.coef - expected.intercept) ** 2))
        assert abs(result["mse"][i] - expected_mse) < 1e-8

def test_path_stable_when_fewer_samples_than_features():
    X, y, _ = make_correlated_regression(n_samples=5, n_features=15, correlation=0.1, noise=0.2, seed=1)
    result = compute_path(X, y, [0.5, 5.0], method="lasso")
    assert all(np.isfinite(v) for row in result["coefs"] for v in row)
    assert all(np.isfinite(v) for v in result["mse"])

def test_rejects_unknown_method():
    X, y, _ = make_correlated_regression(n_samples=20, n_features=3, correlation=0.0, noise=0.1, seed=0)
    with pytest.raises(ValueError):
        compute_path(X, y, [1.0], method="elastic-net")
