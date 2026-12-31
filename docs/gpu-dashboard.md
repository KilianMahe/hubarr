# Connect gpu-dashboard

[gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard) reads the graphics cards of a Linux server (NVIDIA, AMD and Intel) and serves their measures over a REST API. Hubarr shows them on the **Graphics card** page and in a home page widget, for example to see whether a transcode really uses the card. The page is reserved to administrators and appears in the side menu, in the **Infrastructure** section (in **More** on mobile), once gpu-dashboard is configured.

## Requirements

gpu-dashboard runs on the server that holds the card, and Hubarr must be able to reach it. With an NVIDIA card:

```yaml
services:
  gpu-dashboard:
    image: ghcr.io/kilianmahe/gpu-dashboard:latest
    restart: unless-stopped
    init: true
    ports:
      - '7090:7090' # opened to the network, so that Hubarr can reach it
    environment:
      NVIDIA_DRIVER_CAPABILITIES: utility
      GPU_DASHBOARD_PASSWORD: ${GPU_DASHBOARD_PASSWORD} # at least 12 characters
      GPU_DASHBOARD_API_KEY: ${GPU_DASHBOARD_API_KEY} # at least 24 characters
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

The example of the project only opens the port on the server itself (`127.0.0.1:7090`): open it as above if Hubarr runs elsewhere or in another container. For AMD and Intel cards (experimental) and all the options, see the [gpu-dashboard documentation](https://github.com/KilianMahe/gpu-dashboard#readme).

## Setup

In **Settings → External services → gpu-dashboard**:

| Field   | Value                                                     |
| ------- | --------------------------------------------------------- |
| URL     | Address of gpu-dashboard, e.g. `http://192.168.1.10:7090` |
| API key | The value of `GPU_DASHBOARD_API_KEY`                      |

**Test** calls `/api/v1/version` with the key. gpu-dashboard then shows up on the [Monitoring](./monitoring.md) page with its version, and its updates are checked on GitHub.

## The page

For each card, with its name and driver:

- **Usage**: load of the card, video encoding and decoding (a single video engine on Intel);
- **Video memory**: used, free and total;
- **Status**: temperature (orange 10 °C below the alert threshold, red above it), fan, power draw and clocks.

A measure the card does not report is not shown, rather than shown as zero: many consumer cards do not give their power draw, for example.

**History** draws the usage, video, memory, temperature or power over 24 hours, 7 days or 30 days, for the card chosen in the list when there are several. Hubarr takes a measure at each monitoring check (every minute by default), keeps it 48 hours, then averages it per hour and keeps it 30 days.

The page reads gpu-dashboard every 10 seconds while it is open (at the **System** refresh rate of the display settings). When the measures cannot be read, it gives the reason: unreachable, key refused, or measures frozen for more than 3 minutes.

## Notifications

With [notifications](./notifications.md) set up, a **Graphics card alert** is sent to administrators when a card stays above its temperature threshold for the chosen time. The settings button of the page sets the threshold (85 °C by default) and the time (10 minutes).

## Home page

The **Graphics card** widget of the [home page](./dashboard.md) shows the same measures, for administrators only.
