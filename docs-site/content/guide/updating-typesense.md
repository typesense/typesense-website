---
title: "Upgrade Typesense Between Versions"
description: "Upgrade a Typesense Cloud or self-hosted cluster between versions, including pre-update checks, release-notes review, and rolling-upgrade procedure."
---

# Updating Typesense

Before updating Typesense versions, please make sure you've read the [release notes](https://github.com/typesense/typesense/releases) for each of the versions since the one you'll be upgrading from. 

While we strive hard to minimize any breaking changes between versions, sometimes there might be behavior changes or changes to defaults that might affect search behavior. 
So we recommend testing version upgrades in a staging environment, before updating your production environment.

We'd also recommend having a set of test search terms and expected results that you can use to verify behavior changes between versions. 

[[toc]]

## Typesense Cloud

### Preview a New Version

On a paid cluster, you can preview a newer Typesense version on your own data and traffic before you upgrade.
We create two temporary single-node copies of your cluster, one on its current version and one on the new version, and send both the same writes and searches your cluster receives.
The report then shows the writes the new version handled differently, the searches where it returned different results and the search latency of both versions side by side.

To start a preview, click "Preview v&lt;version&gt;" next to the "New version available" badge on your cluster's dashboard.
You can also click "Preview this version first" under the version picker when you modify your cluster, or use the [Version Previews API](../cloud-management-api/v1/cluster-version-previews.md) or our [MCP server](./typesense-cloud/mcp-server.md).
Then pick a version and how long to run it: 24 hours by default, up to 72 hours.
That time starts once your data has been loaded into the copies, which takes a few minutes to a few hours depending on the size of your dataset.
The report fills in as the copies compare searches, and stays available after the preview ends.
To send your searches to the copies, we record them while the preview runs.
The report's example searches and writes are removed 30 days after the preview ends.

You can stop a preview at any time.
Upgrading the cluster is a configuration change, and starting one ends a running preview.
So you want to [upgrade](#upgrade-steps) once you've read the report.

:::warning Cost
Each copy has your cluster's RAM, CPU and disk, and is billed at the hourly price of a node with that configuration until the preview ends.
If your collections or searches use a remote embedding model or an AI model, both copies call that model with your API key for it.
So those calls add to your bill with that provider and count towards its rate limit.
:::

### Upgrade Steps

If you're running Typesense on Typesense Cloud: 

1. Click on the "Clusters" link on the top nav bar after logging in.
2. Click on your Typesense Cloud cluster's dashboard link
3. Click on the "Cluster Configuration" section in the left pane
4. Click on the "Modify" button on the top of the page
5. On the next screen, you'll be able to pick an upgrade timeframe, and then specify which configuration parameters you want to change
6. Click on "Schedule Change" at the bottom of the page

Once the upgrade is complete, you will receive an email notification to the Cluster Alerts email address you've set in your account page.

You can also schedule an upgrade programmatically, using the Typesense Cloud [Configuration Changes API](../cloud-management-api/v1/cluster-configuration-changes.md).

We support the following configuration changes in Typesense Cloud:
* Upgrading Typesense Server versions
* Downgrading Typesense Server versions (when supported by a version)
* Upgrading or Downgrading RAM
* Upgrading or Downgrading CPU cores
* Enabling or disabling High Performance disk
* Increasing or decreasing disk per node
* Enabling or disabling GPU Acceleration
* Enabling High Availability

For all other types of configuration changes, you would have to provision a new cluster with the desired configuration and reindex your data in it.

### Zero-Downtime Upgrades on Typesense Cloud

**For clusters that have High Availability enabled and/or Search Delivery Network enabled**: the upgrade will happen one node at a time. So the other nodes in the cluster will continue to serve traffic and you should see a zero-downtime upgrade, as long as your client libraries are configured with all of your cluster's hostnames as described below.
Learn more [here](https://cloud-help.typesense.org/article/high-availability) about all the scenarios when HA helps.

:::warning IMPORTANT
When you have a cluster with High Availability enabled, you want to ensure that you have also configured your client libraries as described [here](./high-availability.md#when-using-typesense-cloud-or-a-load-balancer) with all the hostnames you see in your cluster dashboard, before triggering the config change.
:::

**For single-node non-HA clusters**: there will be a downtime of about 5-60 minutes depending on the size of your dataset while the upgrade happens. You want to enable HA on your cluster to avoid this downtime. Note that once HA is enabled on a cluster it cannot be turned off. 

### Version Support Policy

We generally don't backport fixes to older versions of Typesense, and keep rolling forward instead, similar to how Chrome's versioning works.

We still help with issues on older versions. But if an issue you run into needs a code fix, we'll ask you to [upgrade](#upgrade-steps) to the latest major version first.
We then build the fix on top of that version and ship it as an RC build you can upgrade to.

New major versions don't come out on a fixed schedule, so older versions don't have a calendar-based end-of-life date.
The only time we mark one as end-of-life is when it has a security issue, to strongly recommend moving off it.
We never force an upgrade, so your cluster keeps running on it until you upgrade.

## Typesense Self-Hosted

The process of updating Typesense is simple - install the new version of Typesense and restart the server. You won't need to re-index any of your documents. 
Typesense will automatically use the raw data from disk and rebuild the in-memory indices on the new version as needed. 

So if you used the Docker image, just stop the running container, then run `docker run` with the new version. Make sure you pass the same arguments to `docker` run as before.

If you installed Typesense with one of the prebuilt binaries or from one of the package managers, just download the new version of Typesense, replace the binary, or use the package manager to upgrade the DEB/RPM and restart the process.

### Zero-Downtime Upgrades when Self-Hosting

If you've deployed Typesense in a multi-node [Highly Available](./high-availability.md) configuration, you can do zero-downtime upgrades by doing a rolling upgrade. 

To do this, you want to make sure you update **one node at a time**, wait until the `/health` endpoint responds with the status code `200` on the node you just updated, before updating the next node.

#### Upgrade Order
During the upgrade, you want to ensure that the leader of the cluster is using the **older** Typesense version.
In other words, you want to upgrade each of the followers first and the leader last. 
You can determine whether a node is a leader or follower by the value of the `state` field in the <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/cluster-operations.html#debug`">`/debug`</RouterLink> end-point response.

| State | Role     |
|-------|----------|
| 1     | LEADER   |
| 4     | FOLLOWER |

1. Trigger a snapshot to <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/cluster-operations.html#create-snapshot-for-backups`">create a backup</RouterLink> of your data on the leader node.
2. On any follower, stop Typesense and replace the binary via the tar package or via the DEB/RPM installer, or via Docker. (See below for code snippets for each installation method).
3. Start Typesense server back again and wait for node to rejoin the cluster as a follower and catch-up (`/health` should return healthy).
4. Repeat steps 2 and 3 for the other _followers_, leaving the leader node uninterrupted for now.
5. Once all followers have been upgraded to your desired version, stop Typesense on the leader.
6. The other nodes will elect a new leader and keep working.
7. Replace the binary on the old leader and start the Typesense server back again.
8. This node will re-join the cluster as a follower, and we are done.

### Updating via Docker
<Tabs :tabs="['Shell']">
  <template v-slot:Shell>

```bash
docker stop <container_id>

docker run -p 8108:8108 \
            -v"$(pwd)"/typesense-data:/data typesense/typesense:{{ $site.themeConfig.typesenseLatestVersion }} \
            --data-dir /data \
            --api-key=$TYPESENSE_API_KEY \
            --enable-cors
```

  </template>
</Tabs>

### Updating RPM package

<Tabs :tabs="['Shell']">
  <template v-slot:Shell>

```bash
# x64
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-1.x86_64.rpm
sudo yum install ./typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-1.x86_64.rpm

# arm64
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-1.aarch64.rpm
sudo yum install ./typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-1.aarch64.rpm

# Start Typesense
sudo systemctl restart typesense-server.service
```

  </template>
</Tabs>

### Updating DEB package

<Tabs :tabs="['Shell']">
  <template v-slot:Shell>

```bash
# x64
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-amd64.deb
sudo apt install ./typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-amd64.deb

# arm64
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-arm64.deb
sudo apt install ./typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-arm64.deb

# Start Typesense
sudo systemctl restart typesense-server.service
```

  </template>
</Tabs>

### Updating Linux binary

<Tabs :tabs="['Shell']">
  <template v-slot:Shell>

```bash
# x64
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-linux-amd64.tar.gz
tar -xzf typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-linux-amd64.tar.gz

# arm64
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-linux-arm64.tar.gz
tar -xzf typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-linux-arm64.tar.gz

mv ./typesense-server $PATH_TO_EXISTING_BINARY

kill <TYPESENSE_PROCESS_ID> # will gracefully shutdown

# Start Typesense
export TYPESENSE_API_KEY=xyz
./typesense-server --data-dir="$(pwd)"/typesense-data --api-key=$TYPESENSE_API_KEY --enable-cors
```

  </template>
</Tabs>

### Updating Mac binary

<Tabs :tabs="['Shell']">
  <template v-slot:Shell>

```bash
# Apple Silicon CPU 
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-darwin-arm64.tar.gz
tar -xzf typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-darwin-arm64.tar.gz

# Intel CPU 
curl -O https://dl.typesense.org/releases/{{ $site.themeConfig.typesenseLatestVersion }}/typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-darwin-amd64.tar.gz
tar -xzf typesense-server-{{ $site.themeConfig.typesenseLatestVersion }}-darwin-amd64.tar.gz

mv ./typesense-server $PATH_TO_EXISTING_BINARY

kill <TYPESENSE_PROCESS_ID> # will gracefully shutdown

# Start Typesense
export TYPESENSE_API_KEY=xyz
./typesense-server --data-dir="$(pwd)"/typesense-data --api-key=$TYPESENSE_API_KEY --enable-cors
```

  </template>
</Tabs>

### Updating on macOS via Homebrew

<Tabs :tabs="['Shell']">
  <template v-slot:Shell>

```bash
brew services stop typesense-server
brew install typesense/tap/typesense-server@{{ $site.themeConfig.typesenseLatestVersion }}
brew services start typesense-server@{{ $site.themeConfig.typesenseLatestVersion }}
```

  </template>
</Tabs>
