// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "NEXUSTVInstaller",
    platforms: [
        .iOS(.v16),
        .macOS(.v13)
    ],
    products: [
        .library(
            name: "NEXUSTVInstallerCore",
            targets: ["NEXUSTVInstaller"]
        )
    ],
    targets: [
        .target(
            name: "NEXUSTVInstaller",
            path: "Sources/NEXUSTVInstaller"
        )
    ]
)
