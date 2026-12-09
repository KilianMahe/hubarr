# Connect SABnzbd

Hubarr drives [SABnzbd](https://sabnzbd.org): live download queue, actions, speed limit, adding NZBs and history. These screens are reserved for administrators.

## Configure the service

1. In SABnzbd, copy the **API key** (_Config → General → Security_).
2. In Hubarr, open **Settings → Services → SABnzbd**, enter the **URL** (for example `http://sabnzbd:8080`) and the API key.
3. **Test** checks the connection; save.

## The page

- **Header**: **Add NZB**, then **Pause all** and **Resume all** as round buttons; a **Paused** badge under the title while the queue is paused.
- **Statistics card**: download speed in large type, active and queued downloads, time left, free space, and the **Speed limit** field in MB/s (empty = unlimited).
- **Queue**: refreshed every 3 seconds, filtered by state (a left panel with counts on screens 1600 px wide and more, chips otherwise) and by name, sorted; list (one card per download), table (computer only) and compact views, in the **Display** menu, with the same coloured progress rail as the torrent clients. Pause, resume and delete one item (partial files are removed), or several after selecting them (**Selection mode**). An NZB being fetched shows its wait time.
- **Details**: status, category, sizes, progress, speed, time left, identifier and failure reason.
- **Add NZB**: URLs (one per line) or `.nzb` files, optional category.
- **Recent history**: the last 15 downloads, and **View all** for the full history, 50 per page.

## Troubleshooting

- **"Host not allowed"**: add SABnzbd's host name, as Hubarr uses it, to _Config → Special → host_whitelist_.
- **API key refused**: copy the API key again (not the NZB key).
