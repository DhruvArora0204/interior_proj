"""
Generates a realistic architectural perspective room photograph for testing LumaSpace.
Contains:
- Ceiling with pendant lighting hook
- Back wall with window frame & accent artwork area
- Parquet / wooden floor plane with perspective depth
- Left and right walls converging towards central vanishing point
"""
from PIL import Image, ImageDraw, ImageFilter
import math

def create_sample_room(filepath: str, width: int = 1200, height: int = 800):
    img = Image.new("RGB", (width, height), "#202020")
    draw = ImageDraw.Draw(img)

    horizon_y = int(height * 0.45)
    vp_x = int(width * 0.5)

    # 1. Ceiling (Upper region)
    # Gradient from soft grey to warm white
    for y in range(horizon_y):
        ratio = y / horizon_y
        r = int(220 + 20 * ratio)
        g = int(220 + 20 * ratio)
        b = int(225 + 15 * ratio)
        draw.line([(0, y), (width, y)], fill=(r, g, b))

    # 2. Floor Plane (Lower region)
    # Warm wood floor with perspective planks
    for y in range(horizon_y, height):
        ratio = (y - horizon_y) / (height - horizon_y)
        # Closer = richer, warmer wood tone
        r = int(180 * ratio + 100 * (1 - ratio))
        g = int(135 * ratio + 80 * (1 - ratio))
        b = int(95 * ratio + 60 * (1 - ratio))
        draw.line([(0, y), (width, y)], fill=(r, g, b))

    # Draw perspective floor planks
    for px in range(-width // 2, width + width // 2, 70):
        draw.line([(vp_x, horizon_y), (px, height)], fill=(120, 85, 55), width=2)

    # 3. Walls
    # Back wall rectangle
    bw_w = int(width * 0.6)
    bw_h = int(height * 0.38)
    bw_x1 = int(width * 0.2)
    bw_y1 = int(horizon_y - bw_h * 0.6)
    bw_x2 = bw_x1 + bw_w
    bw_y2 = bw_y1 + bw_h
    draw.rectangle([bw_x1, bw_y1, bw_x2, bw_y2], fill="#E5E0D8", outline="#D0C9BF", width=3)

    # Side walls
    # Left wall polygon
    draw.polygon([(0, 0), (bw_x1, bw_y1), (bw_x1, bw_y2), (0, height)], fill="#D8D2C6", outline="#C4BDB0")
    # Right wall polygon
    draw.polygon([(width, 0), (bw_x2, bw_y1), (bw_x2, bw_y2), (width, height)], fill="#CFC8BC", outline="#BBB3A5")

    # 4. Large Window on Back Wall
    win_w = int(bw_w * 0.35)
    win_h = int(bw_h * 0.65)
    win_x = bw_x1 + int(bw_w * 0.1)
    win_y = bw_y1 + int(bw_h * 0.15)
    # Outside sky through window
    draw.rectangle([win_x, win_y, win_x + win_w, win_y + win_h], fill="#93C5FD", outline="#374151", width=4)
    # Window panes
    mid_x = win_x + win_w // 2
    mid_y = win_y + win_h // 2
    draw.line([(mid_x, win_y), (mid_x, win_y + win_h)], fill="#374151", width=3)
    draw.line([(win_x, mid_y), (win_x + win_w, mid_y)], fill="#374151", width=3)

    # 5. Accent Art Frame on Right side of Back Wall
    art_w = int(bw_w * 0.22)
    art_h = int(bw_h * 0.5)
    art_x = bw_x1 + int(bw_w * 0.65)
    art_y = bw_y1 + int(bw_h * 0.2)
    draw.rectangle([art_x, art_y, art_x + art_w, art_y + art_h], fill="#1F2937", outline="#8B5CF6", width=3)
    draw.text((art_x + 15, art_y + art_h // 2 - 10), "LumaSpace Art", fill="#F3F4F6")

    # Soften slightly for photographic realism
    img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
    img.save(filepath, "JPEG", quality=95)
    print(f"Sample room generated at: {filepath}")

if __name__ == "__main__":
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else "sample_room.jpg"
    create_sample_room(out)
