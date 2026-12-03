# Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
# SPDX-License-Identifier: 0BSD

# pnpm's prebuilt executable, as https://pnpm.io/nix#getting-pnpm describes.
# The version comes from packageManager. For a new version, get each hash with
# `nix --extra-experimental-features nix-command store prefetch-file --hash-type sha512 <url>`.
{ lib, stdenvNoCC, fetchurl }:

let
  version = lib.removePrefix "pnpm@" (lib.importJSON ../package.json).packageManager;
  # The musl builds are static, so they need no dynamic linker on the host.
  targets = {
    x86_64-linux = { name = "linux-x64-musl"; hash = "sha512-GRsFj54bSmdhceZwrA+zReMfGJw6X6qpC4pJh6iLaUcy3p0fG7A7Zqr70AKmtzvW1Zm2VGkeeIzja6QSkN09Vw=="; };
    aarch64-linux = { name = "linux-arm64-musl"; hash = "sha512-LtURUp1sJoS0ENQtKLk+oTI7oSlcEDHl3SOxxS8AUD/FTmP1AM1htwYwxi+91J+MTinOYqcUFrgb1f87Zn1Vfw=="; };
    aarch64-darwin = { name = "darwin-arm64"; hash = "sha512-NXG2kaXA7ui3T7aznhAmG8AwWZ/BmKkxqT9DIIQJ0jU1jLKkRhGce1gbyJ+RAeGKx0HcRHAJbRi38lcHgpCteA=="; };
  };
  target = targets.${stdenvNoCC.hostPlatform.system};
in
stdenvNoCC.mkDerivation {
  pname = "pnpm";
  inherit version;
  src = fetchurl {
    url = "https://registry.npmjs.org/@pnpm/exe.${target.name}/-/exe.${target.name}-${version}.tgz";
    inherit (target) hash;
  };
  installPhase = "install -Dm755 pnpm $out/bin/pnpm";
}
