{ pkgs ? import <nixpkgs> {} }:

let
  dpmVersion = "3.7.6";
  system = pkgs.stdenv.hostPlatform.system;
  os = if pkgs.stdenv.isDarwin then "darwin" else "linux";
  arch = if pkgs.stdenv.isAarch64 then "arm64" else "amd64";

  dpmHashes = {
    "x86_64-linux" = "sha256:1j2sxgy5jfh24x2hm6hk56ggb5s0b6700sl5hrazzk81ci39mf6s";
    "aarch64-linux" = "sha256:0mbgfk09kndag9r0gm7791nqlisxq8a011qac5g3f5wmgij62m2d";
    "aarch64-darwin" = "sha256:0m7xlbkv2isyvx4axzl3wshfbyymnkcl1x3gf0xmhayn3c9ns7x9";
  };
  dpmHash = dpmHashes.${system} or (throw "Unsupported system: ${system}");
in
pkgs.stdenv.mkDerivation {
  pname = "dpm";
  version = dpmVersion;

  src = builtins.fetchurl {
    name = "dpm-sdk-${dpmVersion}.tar.gz";
    url = "https://get.digitalasset.com/install/dpm-sdk/dpm-${dpmVersion}-${os}-${arch}.tar.gz";
    sha256 = dpmHash;
  };
  nativeBuildInputs = [ pkgs.yq-go ];
  dontUnpack = true;
  installPhase = ''
    mkdir -p $out
    tar --strip-components=1 -C $out -xzf $src
    chmod -R u+w $out
    # We need just these components from the SDK, to save space
    yq --inplace \
      '.spec.components |= with_entries(
        select(   .key == "damlc"
               or .key == "daml-script"
               or .key == "codegen"
               or .key == "canton-open-source"
               or .key == "upgrade-check"
               )
              )' \
      $out/sdk-manifest.yaml
    DPM_HOME=$out $out/bin/dpm bootstrap $out

    # damlc ide expects script-service.jar inside its own resources directory,
    # but dpm installs it as a separate daml-script component. SDK component
    # versions may differ from the SDK release version.

    script_jar=$(echo $out/cache/components/daml-script/*/script-service.jar | awk '{print $1}')
    if [ -z "$script_jar" ] || [ ! -f "$script_jar" ]; then
      echo "script-service.jar not found under daml-script components" >&2
      exit 1
    fi
    for damlc_dir in $out/cache/components/damlc/*/damlc-dist-dpm; do
      mkdir -p "$damlc_dir/lib/resources"
      ln -sfn "$script_jar" "$damlc_dir/lib/resources/script-service.jar"
    done

    rm -rf $out/oci-registry
    rm -rf $out/cache/oci-layout/*

    mkdir -p $out/nix-support
    echo export DPM_HOME=$out > $out/nix-support/setup-hook
    echo export DPM_SDK_VERSION=${dpmVersion} >> $out/nix-support/setup-hook
  '';
}
