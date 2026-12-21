---
sidebar_position: 1
---

# Deployment using Virtual Appliance

ILM virtual appliance is pre-built image of virtual operating system packed in Open Virtual Appliance (OVA) format for running ILM platform.
It is intended for the environments where no Kubernetes cluster is available or the Kubernetes cluster cannot be used for various reasons.

## Virtual appliance content

Virtual Appliance consist of:
* **[Debian](https://www.debian.org/)** Linux operating system with amd64 architecture
* **[RKE2](https://rke2.io)**, also known as RKE Government, which is Rancher's next-generation Kubernetes distribution
* **[Helm](https://helm.sh/)** package manager for Kubernetes to install and upgrade Helm charts
* **[PostgreSQL](https://www.postgresql.org/)** database server to persist platform data
* **ILM Virtual Appliance Tools** as a set of scripts to simplify operations with the virtual appliance
* **SSH server** and default system user that can be used to access console and login into virtual appliance

Virtual appliance does not contain ILM platform containers by default. Containers are downloaded and deployed after the configuration of the virtual appliance is applied.

:::info[ILM container access]
Because of different availability and public/private access to containers, the virtual appliance by default does not contain pre-downloaded containers and images. All required and available containers and images are downloaded once the virtual appliance is configured with the repository and access credentials.
:::

## Virtual appliance requirements

| Resource | Optimum | Minimum |
|----------|---------|---------|
| CPU      | 8 cores | 4 cores |
| RAM      | 16 GB   | 12 GB   |
| disk     | 50 GB   | 20 GB   |

By *minimum* requirements we mean resources which are needed for ILM with all configurable componets and kubernetes installation and for basic evaluation of its features.

:::tip[Resource management]
Resources can be scaled up or down based on the needs of the platform. The resources needed for the ILM platform differs based on the number of managed objects, implemented use-cases, and required connectors.
:::

## Download and import image

1. Open the [appliance download portal](https://va.otilm.com/) with JavaScript enabled. Enter your name, email address and organization, complete the CAPTCHA if prompted, and submit the form.
2. Use the personal link sent to your email address to download the OVA file. If the link expires, submit the form again.
3. If the download supplies an expected SHA-256 checksum, calculate the checksum of the downloaded file and compare the two before importing it. If they differ, download a fresh copy.
4. Verify that your hypervisor can run an `amd64` guest on your host, then follow its instructions to import the OVA.
5. Start the virtual machine and follow [Initialization](./initialization.md) to configure the appliance.

For testing, consult the vendor requirements and OVA import instructions for tools such as [Oracle VirtualBox](https://www.virtualbox.org/wiki/Downloads), [VMware Workstation Pro](https://www.vmware.com/products/desktop-hypervisor/workstation-and-fusion), or [Parallels Desktop](https://www.parallels.com/).
