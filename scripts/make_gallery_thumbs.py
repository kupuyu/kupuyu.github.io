from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(r'E:\deepseek文件\portfolio\public\images\portfolio')
OUT = ROOT / 'thumbs'
OUT.mkdir(exist_ok=True)

for project in ('miao', 'heritage', 'lingxu'):
    src_dir = ROOT / project
    dst_dir = OUT / project
    dst_dir.mkdir(parents=True, exist_ok=True)
    for path in sorted(src_dir.glob('*.jpg')):
        if path.stem in {'cover', 'card'}:
            continue
        with Image.open(path) as im:
            im = ImageOps.exif_transpose(im).convert('RGB')
            im.thumbnail((160, 200), Image.Resampling.LANCZOS)
            im.save(dst_dir / path.name, 'JPEG', quality=82, optimize=True, progressive=True)
            print(f'{project}/{path.name}: {im.width}x{im.height} {(dst_dir / path.name).stat().st_size // 1024}KB')