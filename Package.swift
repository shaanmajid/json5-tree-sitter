// swift-tools-version:5.6
import PackageDescription

let package = Package(
    name: "TreeSitterJSON5",
    products: [
        .library(name: "TreeSitterJSON5", targets: ["TreeSitterJSON5"]),
    ],
    dependencies: [
        .package(url: "https://github.com/tree-sitter/swift-tree-sitter", from: "0.10.0"),
    ],
    targets: [
        .target(
            name: "TreeSitterJSON5",
            dependencies: [],
            path: ".",
            sources: [
                "src/parser.c",
            ],
            resources: [
                .copy("queries")
            ],
            publicHeadersPath: "bindings/swift",
            cSettings: [.headerSearchPath("src")]
        ),
        .testTarget(
            name: "TreeSitterJSON5Tests",
            dependencies: [
                .product(name: "SwiftTreeSitter", package: "swift-tree-sitter"),
                "TreeSitterJSON5",
            ],
            path: "bindings/swift/TreeSitterJSON5Tests"
        )
    ],
    cLanguageStandard: .c11
)
