# Terrain textures: license and attribution

All textures in this folder come from [Poly Haven](https://polyhaven.com) and are released under
**CC0 1.0 Universal (public domain dedication)**. Attribution is not required, but we credit the source.
License text: https://creativecommons.org/publicdomain/zero/1.0/ and https://polyhaven.com/license

| Files | Asset | Source | Maps (1k JPG) |
| --- | --- | --- | --- |
| `brown_mud_*_1k.jpg` | Brown Mud | https://polyhaven.com/a/brown_mud | diffuse (`diff`), OpenGL normal (`nor`), roughness (`rough`) |
| `leafy_grass_*_1k.jpg` | Leafy Grass | https://polyhaven.com/a/leafy_grass | diffuse (`diff`), OpenGL normal (`nor`), roughness (`rough`) |

Downloaded from `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<asset>/` via the public
Poly Haven API (`https://api.polyhaven.com/files/<asset>`). Files are unmodified.

## How they are used

`src/components/three/SceneCanvas.tsx` loads them with drei `useTexture`, tiles them with repeat
wrapping, and blends bare soil (furrows) and grass (field margins) on a displaced ground mesh.
The diffuse maps are sRGB; normal and roughness maps are linear data textures.

## Adding more

Prefer Poly Haven CC0 1k maps. Keep each scene under about 5 MB of textures. Record every new asset in
the table above.
