#!/usr/bin/env python3
"""Sinh bộ icon Noel (SVG 16x16) + theme.json cho Orca. Chạy: python3 build-icons.py
Chỉ dùng phần tử/thuộc tính Orca cho phép (path, circle, ellipse, rect, polygon, fill, stroke, opacity…)."""
import json
import pathlib

OUT = pathlib.Path(__file__).parent / "icons" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

CREAM, RED, DRED = "#fff8ee", "#d63a40", "#a8232b"
GREEN, LGREEN, DGREEN = "#2f8f55", "#3fae6c", "#1f6b3f"
GOLD, DGOLD = "#f2b632", "#c98a12"
BLUE, DBLUE = "#4b9be0", "#2f6fb0"
ICE, DICE, SNOW = "#cfeaf7", "#7fb7d6", "#ffffff"
EDGE = "#9c917f"  # viền xám ấm để giấy kem không chìm trên nền sáng


def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">{body}</svg>'


# Tuyết phủ mép trên: sóng 5 nhịp từ x=14.5 về x=1.5, bắt đầu ở độ cao y.
def snow_cap(x0, y, right):
    waves = "q-1.3 1.3 -2.6 0" + "t-2.6 0" * 4
    return f'<path fill="{SNOW}" d="M{x0} {y}H{right}v1.4{waves}z"/>'


def folder(body, snow, extra=""):
    return svg(
        f'<path fill="{body}" d="M1.5 3.5h4.2L7 5h7.5v8.5h-13z"/>'
        f'{extra}{snow_cap(1.5, 5, 14.5)}'
    )


def folder_open(back, front, extra=""):
    return svg(
        f'<path fill="{back}" d="M1.5 3.5h4.2L7 5h6.5v8.5h-12z"/>'
        f'<path fill="{SNOW}" d="M7 5h6.5v1.3H7z"/>'
        f'<path fill="{front}" d="M3.4 7h12.1l-1.9 6.5H1.5z"/>{extra}'
    )


BERRIES = f'<circle cx="5.2" cy="10.6" r="1" fill="{RED}"/><circle cx="7.4" cy="11.4" r="1" fill="{RED}"/>'
RIBBON = f'<rect x="7.2" y="5" width="1.6" height="8.5" fill="{RED}"/><rect x="7.2" y="8.2" width="1.6" height="1.2" fill="{DRED}"/>'


def bauble(color, shade, cap=GOLD):
    return svg(
        f'<rect x="6.2" y="0.8" width="3.6" height="2.4" rx=".6" fill="{cap}"/>'
        f'<circle cx="8" cy="9.4" r="5.6" fill="{color}"/>'
        f'<path fill="none" stroke="{shade}" stroke-width="1.2" d="M2.8 10.6q5.2 2.6 10.4 0"/>'
        f'<path fill="{SNOW}" opacity=".55" d="M4.7 7.4q.5-2 2.2-2.7-.2 1.9-1 3.4z"/>'
    )


# Mũ ông già Noel, vẽ trong khung 16x16; dùng cho icon file test và (thu nhỏ) icon thư mục tests.
HAT = (
    f'<path fill="{RED}" d="M2.5 12.5C3 6 7 2.5 12 4.2c-1.8 2.2-1.6 5.3 1.5 8.3z"/>'
    f'<rect x="1.8" y="11.6" width="12.4" height="3" rx="1.5" fill="{CREAM}" stroke="{EDGE}" stroke-width=".6"/>'
    f'<circle cx="12.6" cy="4" r="1.9" fill="{SNOW}" stroke="{EDGE}" stroke-width=".6"/>'
)
STAR = (
    f'<polygon fill="{GOLD}" stroke="{DGOLD}" stroke-width=".4" stroke-linejoin="round" '
    f'points="8,6.6 9,8.9 11.5,9.1 9.6,10.7 10.2,13.1 8,11.8 5.8,13.1 6.4,10.7 4.5,9.1 7,8.9"/>'
)
LABEL = (
    f'<rect x="3.5" y="7.4" width="9" height="4.6" rx=".6" fill="{CREAM}"/>'
    f'<path fill="none" stroke="{EDGE}" stroke-width=".8" d="M5 9.1h6M5 10.8h4"/>'
)
MINI_HAT = f'<g transform="translate(6.6 5.6) scale(.55)">{HAT}</g>'

ICONS = {
    "file": svg(
        f'<path fill="{CREAM}" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round" d="M3 1.4h6.6L13 4.8v9.8H3z"/>'
        f'<path fill="{RED}" d="M9.6 1.4v3.4H13z"/>'
        f'<path fill="{GREEN}" d="M8 7.2l2 2.6H9.2l1.6 2.2H5.2L6.8 9.8H6z"/>'
    ),
    "folder": folder(GREEN, SNOW, RIBBON),
    "folder-open": folder_open(DGREEN, LGREEN, BERRIES),
    "folder-ice": folder(DICE, SNOW),
    "folder-ice-open": folder_open(DICE, ICE),
    "swift": bauble(RED, DRED),
    "js": bauble(GOLD, DGOLD, cap=RED),
    "ts": bauble(BLUE, DBLUE),
    "json": svg(
        f'<polygon fill="{GOLD}" stroke="{DGOLD}" stroke-width=".7" stroke-linejoin="round" '
        f'points="8,1.2 10,5.8 15,6.2 11.2,9.5 12.4,14.4 8,11.8 3.6,14.4 4.8,9.5 1,6.2 6,5.8"/>'
    ),
    "md": svg(
        f'<path fill="{CREAM}" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round" d="M1.6 3.4h12.8v9.2H1.6z"/>'
        f'<path fill="none" stroke="{EDGE}" stroke-width=".8" stroke-linejoin="round" d="M1.8 3.6L8 8.6l6.2-5"/>'
        f'<circle cx="8" cy="9.2" r="2.1" fill="{RED}"/><circle cx="8" cy="9.2" r=".8" fill="{DRED}"/>'
    ),
    "py": svg(
        f'<path fill="none" stroke="{RED}" stroke-width="2.6" stroke-linecap="round" d="M10.8 14.4V5.2A3.4 3.4 0 0 0 4 5.2"/>'
        f'<path fill="none" stroke="{SNOW}" stroke-width="1" stroke-dasharray="1.5 2.1" d="M10.8 14V5.2A3.4 3.4 0 0 0 4.1 5.2"/>'
    ),
    "image": svg(
        f'<g stroke="{DICE}" stroke-width="1.6" stroke-linecap="round" fill="none">'
        f'<path d="M8 1.6v12.8M2.5 4.8l11 6.4M13.5 4.8l-11 6.4"/></g>'
        f'<g stroke="{ICE}" stroke-width="1" stroke-linecap="round" fill="none">'
        f'<path d="M6.4 2.8L8 4.4l1.6-1.6M6.4 13.2L8 11.6l1.6 1.6"/></g>'
        f'<circle cx="8" cy="8" r="1.5" fill="{SNOW}" stroke="{DICE}" stroke-width=".8"/>'
    ),
    "config": svg(
        f'<rect x="2" y="6" width="12" height="8.4" rx=".8" fill="{RED}"/>'
        f'<rect x="1.4" y="4.2" width="13.2" height="2.8" rx=".8" fill="{DRED}"/>'
        f'<rect x="7" y="4.2" width="2" height="10.2" fill="{GOLD}"/>'
        f'<path fill="none" stroke="{GOLD}" stroke-width="1.4" stroke-linecap="round" d="M8 4.2C6 1.2 3.4 2.6 5 4.2M8 4.2C10 1.2 12.6 2.6 11 4.2"/>'
    ),
    "shell": svg(
        f'<path fill="{GOLD}" stroke="{DGOLD}" stroke-width=".7" stroke-linejoin="round" '
        f'd="M8 1.6c-2.6 0-3.8 2-3.8 4.6 0 2.4-.6 3.6-1.8 5h11.2c-1.2-1.4-1.8-2.6-1.8-5 0-2.6-1.2-4.6-3.8-4.6z"/>'
        f'<circle cx="8" cy="12.6" r="1.6" fill="{DGOLD}"/>'
        f'<rect x="7.2" y=".6" width="1.6" height="1.6" rx=".8" fill="{RED}"/>'
    ),
    "gingerbread": svg(
        f'<path fill="#b8742f" stroke="#8a5320" stroke-width=".6" stroke-linejoin="round" '
        f'd="M8 1.2a2.4 2.4 0 0 1 1.4 4.4l4.6.5v2.2l-3.8.5 1.6 5.2H11L8 11.2 5 14H3.2l1.6-5.2L1 8.3V6.1l4.6-.5A2.4 2.4 0 0 1 8 1.2z"/>'
        f'<circle cx="7.2" cy="3.4" r=".5" fill="{CREAM}"/><circle cx="8.8" cy="3.4" r=".5" fill="{CREAM}"/>'
        f'<circle cx="8" cy="7.4" r=".7" fill="{RED}"/><circle cx="8" cy="9.4" r=".7" fill="{GREEN}"/>'
    ),
    "stocking": svg(
        f'<path fill="{RED}" d="M4.8 4.5H10v5.7l3.4 1.6a2 2 0 0 1-1 3.6H6.3a1.5 1.5 0 0 1-1.5-1.5z"/>'
        f'<rect x="4.8" y="7" width="5.2" height="1.2" fill="{GOLD}"/>'
        f'<rect x="4.2" y="1.6" width="6.4" height="3.2" rx=".9" fill="{CREAM}" stroke="{EDGE}" stroke-width=".6"/>'
    ),
    "candy": svg(
        f'<polygon fill="{GOLD}" points="1,4.6 5,8 1,11.4"/><polygon fill="{GOLD}" points="15,4.6 11,8 15,11.4"/>'
        f'<circle cx="8" cy="8" r="4.6" fill="{RED}"/>'
        f'<path fill="none" stroke="{SNOW}" stroke-width="1.3" d="M6 4.1q2.6 3.9 0 7.8M9.7 3.7q2.6 4.3 0 8.6"/>'
    ),
    "snowman": svg(
        f'<circle cx="8" cy="11.6" r="3.7" fill="{SNOW}" stroke="{EDGE}" stroke-width=".6"/>'
        f'<circle cx="8" cy="5.9" r="2.8" fill="{SNOW}" stroke="{EDGE}" stroke-width=".6"/>'
        f'<rect x="5.3" y="1.2" width="5.4" height="1.7" rx=".4" fill="{DGREEN}"/>'
        f'<rect x="5.5" y="8.2" width="5" height="1.2" fill="{RED}"/>'
        f'<polygon fill="#f08a24" points="8,6 10.5,6.5 8,7"/>'
        f'<circle cx="7" cy="5.2" r=".45" fill="#2a241d"/><circle cx="9" cy="5.2" r=".45" fill="#2a241d"/>'
        f'<circle cx="8" cy="11" r=".5" fill="#2a241d"/><circle cx="8" cy="12.8" r=".5" fill="#2a241d"/>'
    ),
    "lock": svg(
        f'<path fill="none" stroke="#8a9096" stroke-width="1.6" d="M5.6 7.2V5.2a2.4 2.4 0 0 1 4.8 0v2"/>'
        f'<rect x="3.4" y="7" width="9.2" height="7.4" rx="1.4" fill="{GOLD}" stroke="{DGOLD}" stroke-width=".7"/>'
        f'<circle cx="8" cy="10.2" r="1.1" fill="{DGOLD}"/><rect x="7.4" y="10.4" width="1.2" height="2" fill="{DGOLD}"/>'
    ),
    "test": svg(HAT),
    "folder-src": folder(GREEN, SNOW, STAR),
    "folder-src-open": folder_open(DGREEN, LGREEN, STAR.replace("8,6.6", "8,7.2")),
    "folder-docs": folder("#b32a33", SNOW, LABEL),
    "folder-docs-open": folder_open("#8c1f27", "#c0343b", LABEL.replace('y="7.4"', 'y="8.2"')),
    "folder-tests": folder(GREEN, SNOW, MINI_HAT),
    "folder-tests-open": folder_open(DGREEN, LGREEN, MINI_HAT),
}

# Ánh xạ: đuôi file → icon. Mọi file không khớp rơi về "file" (giấy kem + cây thông).
EXTENSIONS = {
    "swift": "swift", "js": "js", "mjs": "js", "cjs": "js", "jsx": "js", "ts": "ts", "tsx": "ts",
    "json": "json", "jsonc": "json", "md": "md", "mdx": "md", "markdown": "md", "py": "py",
    "png": "image", "jpg": "image", "jpeg": "image", "gif": "image", "svg": "image", "webp": "image", "heic": "image",
    "yml": "config", "yaml": "config", "toml": "config", "plist": "config", "xcconfig": "config", "ini": "config",
    "sh": "shell", "zsh": "shell", "bash": "shell",
    "html": "stocking", "htm": "stocking",
    "css": "candy", "scss": "candy", "sass": "candy", "less": "candy",
    "xml": "snowman", "xib": "snowman", "storyboard": "snowman",
    "lock": "lock", "resolved": "lock",
    "test.ts": "test", "test.tsx": "test", "test.js": "test", "spec.ts": "test", "spec.tsx": "test", "spec.js": "test",
    "kt": "gingerbread", "kts": "gingerbread", "java": "gingerbread", "gradle": "gingerbread",
}
FILE_NAMES = {"readme.md": "md", "package.json": "json", ".env": "config", ".gitignore": "config", "podfile": "config", "package-lock.json": "lock", "podfile.lock": "lock", "yarn.lock": "lock", ".gitattributes": "config"}
# Thư mục "băng giá": cái ít khi mở (hạ tầng/sinh ra) mang màu băng, thư mục code giữ xanh thông.
ICE_FOLDERS = [".git", ".github", "node_modules", "pods", "deriveddata", "build", ".build", "dist", ".claude", ".orca"]

# Thư mục theo vai trò: mã nguồn mang sao vàng, tài liệu là thư mục đỏ có tờ giấy, test đội mũ ông già Noel.
ROLE_FOLDERS = {
    "folder-src": ["src", "sources", "source", "lib"],
    "folder-docs": ["docs", "doc", "documentation", "plans"],
    "folder-tests": ["tests", "test", "__tests__", "spec", "specs", "e2e"],
}

for name, body in ICONS.items():
    (OUT / f"{name}.svg").write_text(body + "\n")

ref = lambda n: f"icons/{n}.svg"
theme = {
    "schemaVersion": 1,
    "icons": {"file": ref("file"), "folder": ref("folder"), "folder-open": ref("folder-open")},
    "fileNames": {k: ref(v) for k, v in FILE_NAMES.items()},
    "fileExtensions": {k: ref(v) for k, v in EXTENSIONS.items()},
    "folderNames": {**{k: ref("folder-ice") for k in ICE_FOLDERS}, **{k: ref(icon) for icon, names in ROLE_FOLDERS.items() for k in names}},
    "folderNamesExpanded": {**{k: ref("folder-ice-open") for k in ICE_FOLDERS}, **{k: ref(icon + "-open") for icon, names in ROLE_FOLDERS.items() for k in names}},
}
(OUT / "theme.json").write_text(json.dumps(theme, indent=2) + "\n")
print(f"{len(ICONS)} icon, {len(EXTENSIONS)} đuôi file, {len(ICE_FOLDERS)} thư mục băng")
