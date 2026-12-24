from PIL import Image, ImageDraw
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'design/logo/d-rabbit-light.png')

# v0.9.87: 모든 아이콘을 APK 적응형 아이콘처럼 둥근 모서리 없이 만든다.
# 연한 그린 정사각형 바탕 가운데에 얼굴 원만 둔다.
BG = (232, 245, 226, 255)  # #e8f5e2 (APK adaptive icon background)
ICON_SCALE = 0.70

img = Image.open(SRC).convert('RGBA')
if img.size != (1024, 1024):
    img = img.resize((1024, 1024), Image.LANCZOS)

# 얼굴 원형 부분만 잘라낸다 (지름 720, 원형 테두리 포함).
face = img.crop((152, 152, 872, 872))
face_mask = Image.new('L', face.size, 0)
ImageDraw.Draw(face_mask).ellipse([0, 0, face.width - 1, face.height - 1], fill=255)
face_circle = Image.new('RGBA', face.size, (0, 0, 0, 0))
face_circle.paste(face, (0, 0), face_mask)


def square_icon(size, scale=ICON_SCALE, bg=BG):
    canvas = Image.new('RGBA', (size, size), bg)
    s = int(size * scale)
    art = face_circle.resize((s, s), Image.LANCZOS)
    canvas.alpha_composite(art, ((size - s) // 2, (size - s) // 2))
    return canvas


public = os.path.join(ROOT, 'public')

# 웹사이트 / PWA 로고: 둥근 모서리 없는 정사각형.
for size in (1024, 512, 192, 180, 64, 32):
    square_icon(size).save(os.path.join(public, f'icon-{size}.png'))

square_icon(512).save(os.path.join(public, 'logo.png'))

# 인앱 머리글 로고: 같은 정사각형 모양.
square_icon(256).save(os.path.join(public, 'brand-mark.png'))

# Maskable: 같은 정사각형 바탕과 가운데 얼굴.
square_icon(512).save(os.path.join(public, 'icon-maskable-512.png'))

# 둥근 모서리가 없는 1024 사각형 아이콘 (iOS / Windows).
square_icon(1024).save(os.path.join(public, 'icon-square-1024.png'))

# APK: 런처 아이콘은 둥근 모서리 없는 정사각형, 적응형 아이콘은 얼굴 전경 + 밝은 배경.
and_res = os.path.join(ROOT, 'android/app/src/main/res')
legacy = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for dpi, size in legacy.items():
    p = os.path.join(and_res, f'mipmap-{dpi}')
    os.makedirs(p, exist_ok=True)
    square_icon(size).save(os.path.join(p, 'ic_launcher.png'))

fe = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
for dpi, size in fe.items():
    p = os.path.join(and_res, f'mipmap-{dpi}')
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    s = int(size * 0.66)
    art = face_circle.resize((s, s), Image.LANCZOS)
    canvas.alpha_composite(art, ((size - s) // 2, (size - s) // 2))
    canvas.save(os.path.join(p, 'ic_launcher_foreground.png'))

with open(os.path.join(and_res, 'values/ic_launcher_background.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#E8F5E2</color>\n</resources>\n')

# iOS single-size app icon (1024, no alpha), only when the iOS project exists.
ios_icon = os.path.join(ROOT, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
if os.path.isdir(os.path.dirname(ios_icon)):
    square_icon(1024).convert('RGB').save(ios_icon)

# EXE: 둥근 모서리 없는 정사각형 아이콘.
build = os.path.join(ROOT, 'build')
os.makedirs(build, exist_ok=True)
square = square_icon(1024).convert('RGB')
square.save(os.path.join(build, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
square.save(os.path.join(build, 'icon.png'))
print('icons written')
