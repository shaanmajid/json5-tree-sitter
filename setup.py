from platform import python_implementation
from sysconfig import get_config_var

from setuptools import Extension, setup
from setuptools.command.build_ext import build_ext

LIMITED_API = python_implementation() == "CPython" and not get_config_var("Py_GIL_DISABLED")


class BuildExt(build_ext):
    def build_extension(self, ext: Extension):
        if self.compiler.compiler_type != "msvc":
            ext.extra_compile_args = ["-std=c11", "-fvisibility=hidden"]
        else:
            ext.extra_compile_args = ["/std:c11", "/utf-8"]
        super().build_extension(ext)


define_macros = [
    ("PY_SSIZE_T_CLEAN", None),
    ("TREE_SITTER_HIDE_SYMBOLS", None),
]
if LIMITED_API:
    define_macros.append(("Py_LIMITED_API", "0x030B0000"))

setup(
    packages=["json5_tree_sitter", "json5_tree_sitter.queries"],
    package_dir={"": "bindings/python", "json5_tree_sitter.queries": "queries"},
    include_package_data=False,
    package_data={
        "json5_tree_sitter": ["*.pyi", "py.typed"],
        "json5_tree_sitter.queries": ["*.scm"],
    },
    ext_modules=[
        Extension(
            name="json5_tree_sitter._binding",
            sources=[
                "bindings/python/json5_tree_sitter/binding.c",
                "src/parser.c",
            ],
            define_macros=define_macros,
            include_dirs=["src"],
            depends=["src/tree_sitter/parser.h"],
            py_limited_api=LIMITED_API,
        )
    ],
    cmdclass={"build_ext": BuildExt},
    options={"bdist_wheel": {"py_limited_api": "cp311"}} if LIMITED_API else {},
)
