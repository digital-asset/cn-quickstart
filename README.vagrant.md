# Vagrantfile for local development environment

The Vagrantfile creates a local development VM with Nix, direnv, and Docker
Compose preinstalled.

## Requirements

- [Vagrant](https://www.vagrantup.com/downloads)
- [VirtualBox](https://www.virtualbox.org/wiki/Downloads)

## Start

```shell
vagrant up
```

## Use

Connect to the VM from the repository root on the host.

```shell
vagrant ssh
```

Inside the VM, open the Quickstart directory.

```shell
cd ~/cn-quickstart/quickstart
```

Continue with [Quickstart](README.md#quickstart) to run the demo application, or
choose [LocalNet only](README.md#localnet-only) to start the network. Run the
`make` commands from the Quickstart directory.

## Stop

```shell
vagrant halt
```

## Clean up

```shell
vagrant destroy

# Optionally, remove Nix and containerd cache to free up space, this will make
# the next `vagrant up` slower as it will need to re-download all Nix packages
# and container images.
rm .vagrant.volume.img
```

## Notes

- Only Ubuntu 26.04 is tested as a host OS however other Linux distributions
  and Intel-based macOS should work as well.
- Vagrant creates .vagrant.volume.img file which is shared with the VM. This
  file is used to store /nix/cache, /nix/var/nix/db and /var/lib/containerd for
  faster builds and start ups after `vagrant destroy`. The size of the image
  can be changed in the [Vagrantfile](Vagrantfile).
- IP of the VM is set to `192.168.56.10` (it can be changed in the
  [Vagrantfile](Vagrantfile)).
- The VM host can be accessed using [nip.io](https://nip.io) domain names, for
  example:
  - 192.168.56.10.nip.io
  - 192-168-56-10.nip.io
  - myapp.192-168-56-10.nip.io
- Alternatively you can configure port forwarding to localhost by adjusting
  `ports_to_forward` in the [Vagrantfile](Vagrantfile).
