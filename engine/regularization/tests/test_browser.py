import json

import pytest

from engine.regularization.browser import handle


def test_handle_ridge_round_trip():
    args = {"X": [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]], "y": [1.0, 1.0, 2.0], "alpha": 0.5}
    result = json.loads(handle("ridge", json.dumps(args)))
    assert "coef" in result and "intercept" in result
    assert len(result["coef"]) == 2


def test_handle_lasso_round_trip():
    args = {"X": [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]], "y": [1.0, 1.0, 2.0], "alpha": 0.1}
    result = json.loads(handle("lasso", json.dumps(args)))
    assert "coef" in result and "intercept" in result
    assert len(result["coef"]) == 2


def test_handle_path_round_trip():
    args = {
        "X": [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]],
        "y": [1.0, 1.0, 2.0],
        "alphas": [0.1, 1.0],
        "method": "lasso",
    }
    result = json.loads(handle("path", json.dumps(args)))
    assert set(result.keys()) == {"alphas", "coefs", "mse"}
    assert result["alphas"] == [0.1, 1.0]
    assert len(result["coefs"]) == 2
    assert len(result["mse"]) == 2


def test_handle_rejects_unknown_fn():
    with pytest.raises(ValueError):
        handle("unknown", "{}")
