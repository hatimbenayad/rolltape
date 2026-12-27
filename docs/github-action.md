# GitHub Action Guide (`hatimbenayad/rolltape`)

Automatically shoot a 60fps product demo or Launch Mode trailer on every pull request in GitHub Actions using the composite [`action.yml`](../action.yml).

## Quick Example (PR Demo Artifact)

```yaml
name: PR Demo Video

on:
  pull_request:

jobs:
  demo:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Start web app
        run: |
          npm ci
          npm run dev &
          npx wait-on http://localhost:3000

      - name: Record Launch Mode demo with rolltape
        id: rolltape
        uses: hatimbenayad/rolltape@v0.2.0
        with:
          url: http://localhost:3000
          style: launch
          preset: 16:9
          theme: apple-clean
          window-frame: macos-light
          bgm: auto
          brand: MyApp
          out: pr-demo.mp4

      - name: Upload video artifact
        uses: actions/upload-artifact@v4
        with:
          name: pr-demo-video
          path: ${{ steps.rolltape.outputs.video-path }}
```

## Inputs

| Input | Default | Description |
| :--- | :--- | :--- |
| `url` | *(required)* | Target localhost or preview URL |
| `style` | `launch` | `studio` or `launch` |
| `preset` | `16:9` | `16:9`, `1:1`, `9:16`, or `gif` |
| `theme` | `apple-clean` | Any of the 8 built-in studio themes |
| `window-frame` | `macos-light` | `macos-dark`, `macos-light`, `minimal`, `none`, `iphone-dark`, `iphone-light` |
| `bgm` | `auto` | `off`, `auto`, or path to an audio file |
| `brand` | `""` | Optional corner watermark label |
| `out` | `rolltape-demo.mp4` | Output MP4 or GIF path |
