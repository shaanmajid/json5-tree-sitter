"""JSON5 grammar for tree-sitter"""

from importlib.resources import files as _files
from pathlib import Path as _Path

from ._binding import language

__all__ = ["HIGHLIGHTS_QUERY", "language"]


def __getattr__(name):
    if name != "HIGHLIGHTS_QUERY":
        raise AttributeError(f"module {__name__!r} has no attribute {name!r}")

    try:
        query = (_files(__package__) / "queries" / "highlights.scm").read_text(encoding="utf-8")
    except FileNotFoundError:
        # Fallback for editable installs loaded directly from bindings/python.
        query = (_Path(__file__).resolve().parents[3] / "queries" / "highlights.scm").read_text(encoding="utf-8")
    globals()[name] = query
    return query


def __dir__():
    return sorted(set(globals()) | set(__all__))
