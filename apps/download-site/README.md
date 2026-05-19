# MCKLauncher download site

Static HTML landing page. No build step — deploy the `public/` folder as-is.

## Configure `updates.json` URL

By default the page requests **`/launcher/updates.json`** (same origin). With nginx, proxy or alias that path to your bucket, for example:

```nginx
server {
	listen 443 ssl;
	server_name mcklauncher.com;

	root /var/www/mcklauncher-download;
	index index.html;

	location / {
		try_files $uri $uri/ /index.html;
	}

	location /launcher/ {
		proxy_pass https://s3.mcklauncher.com/launcher/;
		proxy_ssl_server_name on;
	}
}
```

To use a full URL instead, set it on the `<html>` element in `public/index.html`:

```html
<html lang="en" data-updates-url="https://s3.mcklauncher.com/launcher/updates.json">
```

## Deploy

Copy `public/` (and its contents) to your web root. The Windows installer link is read from `platforms.windows-x86_64.install_urls[0]` in `updates.json`, falling back to `url` if needed.
