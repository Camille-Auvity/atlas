"""JSON bridge between the regularization engine and the browser.

`handle` is the single entry point the Pyodide web worker calls: it takes
a function name and a JSON-encoded argument object, dispatches to the
pure-numpy engine (`fit_ridge`, `fit_lasso`, `compute_path`), and returns a
JSON-encoded result. Keeping the boundary as plain strings in and out
means the worker only needs `pyodide.runPythonAsync` with two primitive
values — no proxy objects to convert on the TypeScript side.
"""

import json

import numpy as np

from engine.regularization.lasso import fit_lasso
from engine.regularization.path import compute_path
from engine.regularization.ridge import RegressionFit, fit_ridge


def _fit_to_dict(fit: RegressionFit) -> dict:
    """Convert a RegressionFit's numpy values into plain JSON-serializable types."""
    return {"coef": fit.coef.tolist(), "intercept": float(fit.intercept)}


def handle(fn: str, args_json: str) -> str:
    """Dispatch a JSON-encoded call to the regularization engine.

    Args:
        fn: one of "ridge", "lasso", "path".
        args_json: JSON object matching the target function's keyword
            arguments (X/y/alphas as JSON lists).

    Returns:
        A JSON string: `{"coef": [...], "intercept": ...}` for ridge/lasso,
        or `compute_path`'s `{"alphas": [...], "coefs": [...], "mse": [...]}`
        dict for path.

    Raises:
        ValueError: if `fn` is not "ridge", "lasso", or "path".
    """
    args = json.loads(args_json)

    if fn == "ridge":
        X = np.array(args["X"])
        y = np.array(args["y"])
        result = _fit_to_dict(fit_ridge(X, y, args["alpha"]))
    elif fn == "lasso":
        X = np.array(args["X"])
        y = np.array(args["y"])
        kwargs = {}
        if "max_iter" in args:
            kwargs["max_iter"] = args["max_iter"]
        if "tol" in args:
            kwargs["tol"] = args["tol"]
        result = _fit_to_dict(fit_lasso(X, y, args["alpha"], **kwargs))
    elif fn == "path":
        X = np.array(args["X"])
        y = np.array(args["y"])
        # `alphas` stays a plain list: compute_path only iterates/echoes it
        # back, and leaving it a list keeps the result directly JSON-ready
        # (an np.ndarray would need its own .tolist() conversion below).
        result = compute_path(X, y, args["alphas"], args["method"])
    else:
        raise ValueError(f"Unknown fn {fn!r}; expected 'ridge', 'lasso', or 'path'.")

    return json.dumps(result)
