# Add Sugar Bert Boxing Anatomy to the website

This viewer is a static site. It needs no application server. Upload the built files and point an iframe at them. Do not paste the source `index.html` into Elementor; that file expects the built JavaScript, CSS, logo, and 3D rig beside it.

The live site at https://sugarbertboxing.com was not changed. These steps are for whoever maintains that WordPress site.

## Build the upload folder

```sh
npm install
npm run build:site
```

That writes `website/boxing-anatomy/`. The files use relative paths, so the folder can live at `https://sugarbertboxing.com/boxing-anatomy/`.

## Option 1: host it on the Sugar Bert Boxing site

1. Upload the contents of `website/boxing-anatomy/` to the hosting account so `index.html` is at `/boxing-anatomy/index.html`.
2. Open `https://sugarbertboxing.com/boxing-anatomy/` and confirm the figure loads.
3. In WordPress, edit the Elementor page and add an HTML widget, or a Shortcode widget, with this snippet:

```html
<iframe
  src="https://sugarbertboxing.com/boxing-anatomy/"
  title="Sugar Bert Boxing Anatomy"
  style="width:100%;height:860px;border:0;background:#0B0B0D;"
  loading="lazy"
  allow="fullscreen"
></iframe>
```

On a phone the same iframe works. If the page feels short, raise the height, for example to `920px`.

Use a trailing slash on the iframe `src`. The viewer loads the rig from that folder.

## Option 2: link to a hosted copy

If the files are hosted somewhere else that allows the page to be opened directly, link to that address instead of embedding it. A normal link is enough:

```html
<p><a href="https://sugarbertboxing.com/boxing-anatomy/">Open Sugar Bert Boxing Anatomy</a></p>
```

Replace the address if the hosted copy lives on another static host. The host must serve `.glb`, `.json`, `.js`, and `.jpg` files.

## Checks after upload

- The white logo plate is visible on the dark stage.
- Jab, Cross, and the other scenarios still play.
- Credits still lists Human Muscle Rig, MoveKit, and Flexodeal.
- The page works on a desktop browser and a phone.
